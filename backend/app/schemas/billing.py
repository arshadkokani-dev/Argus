from pydantic import BaseModel, field_validator
from app.models.user import PlanTier

class OrderCreateRequest(BaseModel):
    plan_tier: PlanTier

    @field_validator("plan_tier")
    @classmethod
    def validate_paid_tier(cls, value: PlanTier) -> PlanTier:
        if value == PlanTier.FREE:
            raise ValueError("Cannot create a payment order for the FREE tier.")
        return value

class OrderCreateResponse(BaseModel):
    order_id: str
    amount: int
    currency: str
    key_id: str
    plan_tier: str
    mock_mode: bool

class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    plan_tier: PlanTier