from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.plans import get_plan_limits
from app.db.session import get_db
from app.models.scan import Finding
from app.models.target import Target
from app.models.user import User
from app.schemas.scan import FindingResponse
from app.services.ai_advisor import ask_finding_followup, generate_finding_remediation

router = APIRouter(prefix="/api/v1/findings", tags=["Findings & AI Advisor"])


class FollowUpQuestionRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=500)


def _check_ai_quota(db: Session, current_user: User) -> None:
    limits = get_plan_limits(current_user.plan_tier)
    max_ai = limits["max_ai_explanations"]
    used_ai = (
        db.query(Finding)
        .join(Target, Finding.target_id == Target.id)
        .filter(Target.user_id == current_user.id, Finding.ai_explanation.isnot(None))
        .count()
    )
    if used_ai >= max_ai:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{current_user.plan_tier.value} plan limit of {max_ai} AI explanations reached. Upgrade to PRO for 50/month.",
        )


@router.post("/{finding_id}/explain", response_model=FindingResponse)
async def explain_finding(
    finding_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    finding = (
        db.query(Finding)
        .join(Target, Finding.target_id == Target.id)
        .filter(Finding.id == finding_id, Target.user_id == current_user.id)
        .first()
    )
    if not finding:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Finding not found."
        )

    if finding.ai_explanation is None:
        _check_ai_quota(db, current_user)
        finding.ai_explanation = await generate_finding_remediation(finding)
        db.commit()
        db.refresh(finding)

    return finding


@router.post("/{finding_id}/ask")
async def ask_about_finding(
    finding_id: UUID,
    payload: FollowUpQuestionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    finding = (
        db.query(Finding)
        .join(Target, Finding.target_id == Target.id)
        .filter(Finding.id == finding_id, Target.user_id == current_user.id)
        .first()
    )
    if not finding:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Finding not found."
        )

    _check_ai_quota(db, current_user)
    answer = await ask_finding_followup(finding, payload.question)
    return {"finding_id": str(finding.id), "question": payload.question, "answer": answer}