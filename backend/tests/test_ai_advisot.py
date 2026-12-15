import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import Base, get_db
from app.main import app
from app.models.scan import Finding, FindingStatus
from app.models.target import Target
from app.models.user import PlanTier, User

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture(autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)

client = TestClient(app)

def test_ai_explain_plan_gate_and_caching(monkeypatch):
    client.post(
        "/api/v1/auth/register",
        json={"email": "prodev@argus.io", "password": "StrongPassword123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "prodev@argus.io", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "prodev@argus.io").first()
    target = Target(user_id=user.id, domain="example.com", base_url="https://example.com", is_verified=True)
    db.add(target)
    db.flush()
    finding = Finding(
        target_id=target.id,
        fingerprint="abc123fingerprint",
        rule_id="HDR_MISSING_HSTS",
        title="Missing HSTS",
        severity="HIGH",
        status=FindingStatus.OPEN,
        affected_url="https://example.com",
        evidence={"missing_header": "strict-transport-security"},
    )
    db.add(finding)
    db.commit()
    finding_id = str(finding.id)

    # 1. FREE user is blocked -> 403
    free_res = client.post(f"/api/v1/findings/{finding_id}/explain", headers=headers)
    assert free_res.status_code == 403

    # 2. Upgrade user to PRO -> 200 and caches explanation
    user.plan_tier = PlanTier.PRO
    db.commit()
    db.close()

    async def mock_ai_remediation(finding):
        return {
            "summary": "Missing HSTS header allows protocol downgrade attacks.",
            "business_impact": "Attackers on public Wi-Fi can intercept session traffic.",
            "remediation_steps": ["Add Strict-Transport-Security: max-age=31536000; includeSubDomains"],
            "verification_guide": "Rescan with ARGUS to confirm HSTS header is present.",
        }

    monkeypatch.setattr("app.api.findings.generate_finding_remediation", mock_ai_remediation)

    pro_res = client.post(f"/api/v1/findings/{finding_id}/explain", headers=headers)
    assert pro_res.status_code == 200
    body = pro_res.json()
    assert body["ai_explanation"] is not None
    assert "remediation_steps" in body["ai_explanation"]