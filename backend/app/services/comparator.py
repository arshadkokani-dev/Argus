import uuid
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import Base
from app.models.scan import Finding, FindingStatus, Scan, ScanStatus
from app.models.target import Target
from app.models.user import User
from app.scanner.header_checks import RawFinding
from app.services.comparator import reconcile_scan_findings

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def test_reconcile_scan_findings_tracks_new_recurring_and_resolved(db_session):
    user = User(email="sec@argus.io", hashed_password="hashed_secret_value")
    db_session.add(user)
    db_session.flush()

    target = Target(user_id=user.id, domain="example.com", base_url="https://example.com")
    db_session.add(target)
    db_session.flush()

    scan1 = Scan(target_id=target.id, status=ScanStatus.COMPLETED)
    scan2 = Scan(target_id=target.id, status=ScanStatus.COMPLETED)
    db_session.add_all([scan1, scan2])
    db_session.flush()

    # Scan 1 detects HSTS and CSP missing -> both NEW
    scan1_raw = [
        RawFinding("HDR_MISSING_HSTS", "Missing HSTS", "HIGH", "https://example.com", {}),
        RawFinding("HDR_MISSING_CSP", "Missing CSP", "MEDIUM", "https://example.com", {}),
    ]
    events1 = reconcile_scan_findings(db_session, target.id, scan1.id, scan1_raw)
    assert events1 == {"NEW": 2, "RECURRING": 0, "RESOLVED": 0}

    # Developer fixes HSTS, leaves CSP unfixed, and introduces XFO issue -> 1 RESOLVED, 1 RECURRING, 1 NEW
    scan2_raw = [
        RawFinding("HDR_MISSING_CSP", "Missing CSP", "MEDIUM", "https://example.com", {}),
        RawFinding("HDR_MISSING_XFO", "Missing XFO", "MEDIUM", "https://example.com", {}),
    ]
    events2 = reconcile_scan_findings(db_session, target.id, scan2.id, scan2_raw)
    assert events2 == {"NEW": 1, "RECURRING": 1, "RESOLVED": 1}

    hsts_finding = (
        db_session.query(Finding)
        .filter(Finding.target_id == target.id, Finding.rule_id == "HDR_MISSING_HSTS")
        .first()
    )
    assert hsts_finding.status == FindingStatus.RESOLVED
    assert hsts_finding.resolved_at is not None