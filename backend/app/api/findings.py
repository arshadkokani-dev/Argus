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

@router.post("/{finding_id}/explain", response_model=FindingResponse)
async def explain_finding(
    finding_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    limits = get_plan_limits(current_user.plan_tier)
    if not limits["ai_explanations"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="AI remediation explanations require a PRO or AGENCY plan.",
        )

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
    limits = get_plan_limits(current_user.plan_tier)
    if not limits["ai_explanations"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="AI follow-up Q&A requires a PRO or AGENCY plan.",
        )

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

    answer = await ask_finding_followup(finding, payload.question)
    return {"finding_id": str(finding.id), "question": payload.question, "answer": answer}