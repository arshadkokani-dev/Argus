import asyncio
from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.responses import PlainTextResponse

from app.api.deps import get_current_user
from app.core.plans import get_plan_limits
from app.db.session import get_db
from app.models.scan import (
    Finding,
    FindingEventType,
    Scan,
    ScanFindingEvent,
    ScanStatus,
)
from app.models.target import Target
from app.models.usage import UsageLog, current_billing_period
from app.models.user import User
from app.scanner.engine import run_passive_scan
from app.scanner.ssrf_guard import SSRFBlockedError
from app.schemas.scan import (
    FindingResponse,
    ScanDetailResponse,
    ScanEventResponse,
    ScanResponse,
)
from app.services.comparator import reconcile_scan_findings

router = APIRouter(prefix="/api/v1", tags=["Scans & Findings"])

# Limit concurrent outbound scans to protect server memory and network
SCAN_SEMAPHORE = asyncio.Semaphore(5)


@router.post(
    "/targets/{target_id}/scans",
    response_model=ScanDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def trigger_target_scan(
    target_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target = (
        db.query(Target)
        .filter(Target.id == target_id, Target.user_id == current_user.id)
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Target not found."
        )

    if not target.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Domain ownership must be verified before scanning.",
        )

    limits = get_plan_limits(current_user.plan_tier)
    period = current_billing_period()
    scans_this_month = (
        db.query(UsageLog)
        .filter(
            UsageLog.user_id == current_user.id,
            UsageLog.action == "SCAN",
            UsageLog.billing_period == period,
        )
        .count()
    )
    if scans_this_month >= limits["monthly_scans"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Monthly scan limit ({limits['monthly_scans']}) reached for your {current_user.plan_tier.value} plan.",
        )

    scan = Scan(target_id=target.id, status=ScanStatus.RUNNING)
    db.add(scan)
    db.add(UsageLog(user_id=current_user.id, action="SCAN", billing_period=period))
    db.commit()
    db.refresh(scan)

    try:
        async with SCAN_SEMAPHORE:
            result = await run_passive_scan(target.domain, target.base_url)

        diff_summary = reconcile_scan_findings(
            db=db,
            target_id=target.id,
            scan_id=scan.id,
            raw_findings=result.findings,
        )
        scan.status = ScanStatus.COMPLETED
        scan.score = result.score
        scan.summary_counts = result.summary_counts
        scan.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(scan)
    except SSRFBlockedError as exc:
        scan.status = ScanStatus.FAILED
        scan.error_message = str(exc)
        scan.completed_at = datetime.now(timezone.utc)
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        scan.status = ScanStatus.FAILED
        scan.error_message = f"Scan execution error: {str(exc)[:200]}"
        scan.completed_at = datetime.now(timezone.utc)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Scan failed due to a target connection error.",
        )

    return _build_scan_detail(db, scan, diff_summary)


@router.get("/targets/{target_id}/scans", response_model=list[ScanResponse])
def list_target_scans(
    target_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target = (
        db.query(Target)
        .filter(Target.id == target_id, Target.user_id == current_user.id)
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Target not found."
        )

    return (
        db.query(Scan)
        .filter(Scan.target_id == target.id)
        .order_by(Scan.started_at.desc())
        .all()
    )


@router.get("/scans/{scan_id}", response_model=ScanDetailResponse)
def get_scan_detail(
    scan_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    scan = (
        db.query(Scan)
        .join(Target, Scan.target_id == Target.id)
        .filter(Scan.id == scan_id, Target.user_id == current_user.id)
        .first()
    )
    if not scan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found."
        )

    return _build_scan_detail(db, scan)


def _build_scan_detail(
    db: Session, scan: Scan, diff_summary: dict[str, int] | None = None
) -> ScanDetailResponse:
    rows = (
        db.query(ScanFindingEvent, Finding)
        .join(Finding, ScanFindingEvent.finding_id == Finding.id)
        .filter(ScanFindingEvent.scan_id == scan.id)
        .all()
    )

    computed_diff = {"NEW": 0, "RECURRING": 0, "RESOLVED": 0}
    events: list[ScanEventResponse] = []
    for event, finding in rows:
        computed_diff[event.event_type.value] += 1
        events.append(
            ScanEventResponse(
                event_type=event.event_type,
                finding=FindingResponse.model_validate(finding),
            )
        )

    return ScanDetailResponse(
        id=scan.id,
        target_id=scan.target_id,
        status=scan.status,
        score=scan.score,
        summary_counts=scan.summary_counts,
        error_message=scan.error_message,
        started_at=scan.started_at,
        completed_at=scan.completed_at,
        diff_summary=diff_summary or computed_diff,
        events=events,
    )

@router.get("/scans/{scan_id}/export", response_class=PlainTextResponse)
def export_scan_report(
    scan_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(Scan, Target)
        .join(Target, Scan.target_id == Target.id)
        .filter(Scan.id == scan_id, Target.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found."
        )

    scan, target = row
    detail = _build_scan_detail(db, scan)
    score_display = f"{scan.score}/100" if scan.score is not None else "N/A"

    lines = [
        f"# ARGUS Security Audit Report — {target.domain}",
        "",
        f"- **Target URL:** {target.base_url}",
        f"- **Scan ID:** `{scan.id}`",
        f"- **Status:** {scan.status.value}",
        f"- **Security Score:** **{score_display}**",
        f"- **Fix Verification Summary:** {detail.diff_summary['NEW']} New | {detail.diff_summary['RECURRING']} Recurring | {detail.diff_summary['RESOLVED']} Resolved",
        "",
        "## Findings & Verification Status",
        "",
    ]

    if not detail.events:
        lines.append("No vulnerabilities detected. All passive security checks passed.")
    else:
        for ev in detail.events:
            f = ev.finding
            lines.extend(
                [
                    f"### [{f.severity}] {f.title} (`{ev.event_type.value}`)",
                    f"- **Rule ID:** `{f.rule_id}`",
                    f"- **Affected URL:** {f.affected_url}",
                    f"- **Evidence:** `{f.evidence}`",
                ]
            )
            if f.ai_explanation:
                lines.append(f"- **AI Summary:** {f.ai_explanation.get('summary', '')}")
            lines.append("")

    report_md = "\n".join(lines)
    filename = f"argus-report-{target.domain}.md"
    return PlainTextResponse(
        content=report_md,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )