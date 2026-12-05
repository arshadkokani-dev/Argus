from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import PlanTier, User
from app.schemas.billing import (
    OrderCreateRequest,
    OrderCreateResponse,
    PaymentVerifyRequest,
)
from app.schemas.user import UserResponse
from app.services.billing import create_razorpay_order, verify_razorpay_signature

router = APIRouter(prefix="/api/v1/billing", tags=["Billing & Subscriptions"])

@router.post("/create-order", response_model=OrderCreateResponse)
async def create_subscription_order(
    payload: OrderCreateRequest,
    current_user: User = Depends(get_current_user),
):
    if current_user.plan_tier == payload.plan_tier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You are already subscribed to the {payload.plan_tier.value} plan.",
        )

    order = await create_razorpay_order(current_user.id, payload.plan_tier)
    return OrderCreateResponse(**order)

@router.post("/verify", response_model=UserResponse)
def verify_subscription_payment(
    payload: PaymentVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.plan_tier == PlanTier.FREE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid target plan tier.",
        )

    is_valid = verify_razorpay_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
    )
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay payment signature.",
        )

    current_user.plan_tier = payload.plan_tier
    current_user.subscription_status = "active"
    db.commit()
    db.refresh(current_user)
    return current_user