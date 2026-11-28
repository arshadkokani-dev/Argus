import asyncio
import pytest

from app.scanner.engine import calculate_security_score, run_passive_scan
from app.scanner.header_checks import RawFinding
from app.scanner.ssrf_guard import SSRFBlockedError


def test_calculate_security_score():
    findings = [
        RawFinding("R1", "Critical Bug", "CRITICAL", "https://example.com", {}),
        RawFinding("R2", "High Bug", "HIGH", "https://example.com", {}),
        RawFinding("R3", "Medium Bug", "MEDIUM", "https://example.com", {}),
        RawFinding("R4", "Low Bug", "LOW", "https://example.com", {}),
    ]
    score, counts = calculate_security_score(findings)
    # 100 - (30 + 15 + 8 + 3) = 44
    assert score == 44
    assert counts == {"CRITICAL": 1, "HIGH": 1, "MEDIUM": 1, "LOW": 1}


def test_calculate_security_score_floors_at_zero():
    findings = [
        RawFinding(f"R{i}", "Critical Bug", "CRITICAL", "https://example.com", {})
        for i in range(5)
    ]
    score, counts = calculate_security_score(findings)
    assert score == 0
    assert counts["CRITICAL"] == 5


def test_run_passive_scan_aborts_on_ssrf(monkeypatch):
    def fake_validate(hostname: str):
        raise SSRFBlockedError("Blocked loopback IP")

    monkeypatch.setattr("app.scanner.engine.resolve_and_validate_host", fake_validate)

    with pytest.raises(SSRFBlockedError):
        asyncio.run(run_passive_scan("localhost", "https://localhost"))