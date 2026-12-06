from datetime import datetime, timezone
from uuid import UUID
from sqlalchemy.orm import Session

from app.models.scan import (
    Finding,
    FindingEventType,
    FindingStatus,
    ScanFindingEvent,
    compute_finding_fingerprint,
)
from app.scanner.header_checks import RawFinding

def reconcile_scan_findings(
    db: Session,
    target_id: UUID,
    scan_id: UUID,
    raw_findings: list[RawFinding],
) -> dict[str, int]:
    existing_findings = (
        db.query(Finding).filter(Finding.target_id == target_id).all()
    )
    existing_by_fp = {f.fingerprint: f for f in existing_findings}

    seen_fingerprints: set[str] = set()
    diff_counts = {"NEW": 0, "RECURRING": 0, "RESOLVED": 0}
    now = datetime.now(timezone.utc)

    for raw in raw_findings:
        fp = compute_finding_fingerprint(raw.rule_id, raw.affected_url)
        if fp in seen_fingerprints:
            continue
        seen_fingerprints.add(fp)

        existing = existing_by_fp.get(fp)
        if existing is None:
            finding = Finding(
                target_id=target_id,
                first_seen_scan_id=scan_id,
                last_seen_scan_id=scan_id,
                fingerprint=fp,
                rule_id=raw.rule_id,
                title=raw.title,
                severity=raw.severity,
                status=FindingStatus.OPEN,
                affected_url=raw.affected_url,
                evidence=raw.evidence,
            )
            db.add(finding)
            db.flush()

            db.add(
                ScanFindingEvent(
                    scan_id=scan_id,
                    finding_id=finding.id,
                    event_type=FindingEventType.NEW,
                )
            )
            diff_counts["NEW"] += 1
        else:
            was_resolved = existing.status == FindingStatus.RESOLVED
            existing.last_seen_scan_id = scan_id
            existing.status = FindingStatus.OPEN
            existing.resolved_at = None
            existing.evidence = raw.evidence

            event_type = (
                FindingEventType.NEW if was_resolved else FindingEventType.RECURRING
            )
            db.add(
                ScanFindingEvent(
                    scan_id=scan_id,
                    finding_id=existing.id,
                    event_type=event_type,
                )
            )
            diff_counts[event_type.value] += 1

    for fp, finding in existing_by_fp.items():
        if finding.status == FindingStatus.OPEN and fp not in seen_fingerprints:
            finding.status = FindingStatus.RESOLVED
            finding.resolved_at = now
            db.add(
                ScanFindingEvent(
                    scan_id=scan_id,
                    finding_id=finding.id,
                    event_type=FindingEventType.RESOLVED,
                )
            )
            diff_counts["RESOLVED"] += 1

    db.commit()
    return diff_counts