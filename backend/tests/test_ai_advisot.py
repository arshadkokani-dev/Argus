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

    async def mock_ai_remediation(finding):
        return {
            "summary": "Missing HSTS header allows protocol downgrade attacks.",
            "business_impact": "Attackers on public Wi-Fi can intercept session traffic.",
            "remediation_steps": ["Add Strict-Transport-Security: max-age=31536000; includeSubDomains"],
            "verification_guide": "Rescan with ARGUS to confirm HSTS header is present.",
        }

    monkeypatch.setattr("app.api.findings.generate_finding_remediation", mock_ai_remediation)

    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "prodev@argus.io").first()
    target = Target(user_id=user.id, domain="example.com", base_url="https://example.com", is_verified=True)
    db.add(target)
    db.flush()

    finding_ids = []
    for i in range(6):
        f = Finding(
            target_id=target.id,
            fingerprint=f"fingerprint-{i}",
            rule_id=f"HDR_RULE_{i}",
            title=f"Missing Header {i}",
            severity="HIGH",
            status=FindingStatus.OPEN,
            affected_url="https://example.com",
            evidence={"index": i},
        )
        db.add(f)
        db.flush()
        finding_ids.append(str(f.id))
    db.commit()

    # 1. First 5 AI explanations succeed on FREE trial
    for idx in range(5):
        res = client.post(f"/api/v1/findings/{finding_ids[idx]}/explain", headers=headers)
        assert res.status_code == 200

    # 2. 6th AI explanation is blocked -> 403
    blocked_res = client.post(f"/api/v1/findings/{finding_ids[5]}/explain", headers=headers)
    assert blocked_res.status_code == 403

    # 3. Upgrade user to PRO -> 6th explanation succeeds (200)
    user.plan_tier = PlanTier.PRO
    db.commit()
    db.close()

    pro_res = client.post(f"/api/v1/findings/{finding_ids[5]}/explain", headers=headers)
    assert pro_res.status_code == 200
    assert pro_res.json()["ai_explanation"] is not None