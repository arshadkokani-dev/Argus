import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import Base, get_db
from app.main import app
from app.models import scan, target, usage, user  # noqa: F401
from app.scanner.engine import ScanExecutionResult
from app.scanner.header_checks import RawFinding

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


def test_scan_execution_and_fix_verification_loop(monkeypatch):
    # 1. Register & login owner
    client.post(
        "/api/v1/auth/register",
        json={"email": "secdev@argus.io", "password": "StrongPassword123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "secdev@argus.io", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # 2. Register target
    target_res = client.post(
        "/api/v1/targets",
        json={"domain": "myapp.in"},
        headers=headers,
    )
    target_id = target_res.json()["id"]

    # 3. Cross-tenant isolation: unauthorized user cannot scan owner's target -> 404
    client.post(
        "/api/v1/auth/register",
        json={"email": "intruder@argus.io", "password": "StrongPassword123!"},
    )
    intruder_login = client.post(
        "/api/v1/auth/login",
        json={"email": "intruder@argus.io", "password": "StrongPassword123!"},
    )
    intruder_headers = {"Authorization": f"Bearer {intruder_login.json()['access_token']}"}
    blocked_scan = client.post(f"/api/v1/targets/{target_id}/scans", headers=intruder_headers)
    assert blocked_scan.status_code == 404

    # 4. Scan #1 detects 2 missing headers -> both marked NEW
    async def mock_scan_1(domain: str, base_url: str):
        return ScanExecutionResult(
            score=77,
            summary_counts={"CRITICAL": 0, "HIGH": 1, "MEDIUM": 1, "LOW": 0},
            findings=[
                RawFinding("HDR_MISSING_HSTS", "Missing HSTS", "HIGH", base_url, {}),
                RawFinding("HDR_MISSING_CSP", "Missing CSP", "MEDIUM", base_url, {}),
            ],
        )

    monkeypatch.setattr("app.api.scans.run_passive_scan", mock_scan_1)
    scan1 = client.post(f"/api/v1/targets/{target_id}/scans", headers=headers).json()
    assert scan1["score"] == 77
    assert scan1["diff_summary"] == {"NEW": 2, "RECURRING": 0, "RESOLVED": 0}

    # 5. Developer fixes HSTS; Scan #2 verifies HSTS=RESOLVED and CSP=RECURRING
    async def mock_scan_2(domain: str, base_url: str):
        return ScanExecutionResult(
            score=92,
            summary_counts={"CRITICAL": 0, "HIGH": 0, "MEDIUM": 1, "LOW": 0},
            findings=[
                RawFinding("HDR_MISSING_CSP", "Missing CSP", "MEDIUM", base_url, {}),
            ],
        )

    monkeypatch.setattr("app.api.scans.run_passive_scan", mock_scan_2)
    scan2 = client.post(f"/api/v1/targets/{target_id}/scans", headers=headers).json()
    assert scan2["score"] == 92
    assert scan2["diff_summary"] == {"NEW": 0, "RECURRING": 1, "RESOLVED": 1}