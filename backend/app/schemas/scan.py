from datetime import datetime
from typing import Any
from uuid import UUID
from pydantic import BaseModel

from app.models.scan import FindingEventType, FindingStatus, ScanStatus


class FindingResponse(BaseModel):
    id: UUID
    rule_id: str
    title: str
    severity: str
    status: FindingStatus
    affected_url: str
    evidence: dict[str, Any]
    ai_explanation: dict[str, Any] | None = None
    resolved_at: datetime | None = None

    model_config = {"from_attributes": True}


class ScanEventResponse(BaseModel):
    event_type: FindingEventType
    finding: FindingResponse


class ScanResponse(BaseModel):
    id: UUID
    target_id: UUID
    status: ScanStatus
    score: int | None = None
    summary_counts: dict[str, int] | None = None
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class ScanDetailResponse(ScanResponse):
    diff_summary: dict[str, int]
    events: list[ScanEventResponse]