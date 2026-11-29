import enum
import hashlib
import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Enum, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.dialects.postgresql import UUID

from app.db.session import Base


class ScanStatus(str, enum.Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FindingStatus(str, enum.Enum):
    OPEN = "OPEN"
    RESOLVED = "RESOLVED"


class FindingEventType(str, enum.Enum):
    NEW = "NEW"
    RECURRING = "RECURRING"
    RESOLVED = "RESOLVED"


def compute_finding_fingerprint(rule_id: str, affected_url: str) -> str:
    raw = f"{rule_id.strip().upper()}::{affected_url.strip().lower()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class Scan(Base):
    __tablename__ = "scans"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_id = Column(
        UUID(as_uuid=True),
        ForeignKey("targets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    status = Column(Enum(ScanStatus), default=ScanStatus.PENDING, nullable=False)
    score = Column(Integer, nullable=True)
    summary_counts = Column(JSON, nullable=True)
    error_message = Column(Text, nullable=True)
    started_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    completed_at = Column(DateTime(timezone=True), nullable=True)


class Finding(Base):
    __tablename__ = "findings"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_id = Column(
        UUID(as_uuid=True),
        ForeignKey("targets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    first_seen_scan_id = Column(
        UUID(as_uuid=True), ForeignKey("scans.id", ondelete="SET NULL"), nullable=True
    )
    last_seen_scan_id = Column(
        UUID(as_uuid=True), ForeignKey("scans.id", ondelete="SET NULL"), nullable=True
    )
    fingerprint = Column(String(64), nullable=False, index=True)
    rule_id = Column(String(100), nullable=False)
    title = Column(String(255), nullable=False)
    severity = Column(String(20), nullable=False)
    status = Column(Enum(FindingStatus), default=FindingStatus.OPEN, nullable=False)
    affected_url = Column(String(512), nullable=False)
    evidence = Column(JSON, nullable=False)
    ai_explanation = Column(JSON, nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)


class ScanFindingEvent(Base):
    __tablename__ = "scan_finding_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id = Column(
        UUID(as_uuid=True),
        ForeignKey("scans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    finding_id = Column(
        UUID(as_uuid=True),
        ForeignKey("findings.id", ondelete="CASCADE"),
        nullable=False,
    )
    event_type = Column(Enum(FindingEventType), nullable=False)