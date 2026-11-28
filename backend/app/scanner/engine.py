import asyncio
from dataclasses import dataclass
import httpx

from app.scanner.cookie_checks import analyze_cookies
from app.scanner.header_checks import RawFinding, analyze_response_headers
from app.scanner.path_checks import check_exposed_paths
from app.scanner.ssrf_guard import resolve_and_validate_host
from app.scanner.tls_checks import inspect_tls_certificate

SEVERITY_PENALTIES = {
    "CRITICAL": 30,
    "HIGH": 15,
    "MEDIUM": 8,
    "LOW": 3,
}


@dataclass
class ScanExecutionResult:
    score: int
    summary_counts: dict[str, int]
    findings: list[RawFinding]


def calculate_security_score(findings: list[RawFinding]) -> tuple[int, dict[str, int]]:
    counts = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    penalty = 0

    for finding in findings:
        sev = finding.severity.upper()
        if sev in counts:
            counts[sev] += 1
            penalty += SEVERITY_PENALTIES[sev]

    score = max(0, 100 - penalty)
    return score, counts


async def run_passive_scan(domain: str, base_url: str) -> ScanExecutionResult:
    # 1. Mandatory SSRF protection before any outbound connection
    resolve_and_validate_host(domain)

    all_findings: list[RawFinding] = []

    # 2. Run blocking TLS socket inspection in a worker thread
    tls_findings = await asyncio.to_thread(inspect_tls_certificate, domain)
    all_findings.extend(tls_findings)

    # 3. Fetch homepage without following cross-domain redirects
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
        response = await client.get(base_url)
        headers_dict = dict(response.headers)
        set_cookies = response.headers.get_list("set-cookie")

        all_findings.extend(analyze_response_headers(base_url, headers_dict))
        all_findings.extend(analyze_cookies(base_url, set_cookies))

    # 4. Check signature-verified sensitive paths
    path_findings = await check_exposed_paths(base_url)
    all_findings.extend(path_findings)

    # 5. Compute deterministic security score & summary counts
    score, counts = calculate_security_score(all_findings)
    return ScanExecutionResult(
        score=score,
        summary_counts=counts,
        findings=all_findings,
    )