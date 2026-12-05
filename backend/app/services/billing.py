import hashlib
import hmac
import uuid
import httpx

from app.core.config import settings
from app.models.user import PlanTier

RAZORPAY_ORDERS_URL = "https://razorpay.com"

PLAN_PRICES_PAISE: dict[PlanTier, int] = {
    PlanTier.PRO: 49900,      # ₹499.00
    PlanTier.AGENCY: 149900,  # ₹1,499.00
}

async def create_razorpay_order(user_id: uuid.UUID, target_plan: PlanTier) -> dict:
    if target_plan not in PLAN_PRICES_PAISE:
        raise ValueError("Invalid paid subscription tier.")

    amount_paise = PLAN_PRICES_PAISE[target_plan]
    receipt_id = f"argus_{target_plan.value.lower()}_{uuid.uuid4().hex[:12]}"

    # Local dev / test fallback when Razorpay keys are not yet configured
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return {
            "order_id": f"order_mock_{uuid.uuid4().hex[:14]}",
            "amount": amount_paise,
            "currency": "INR",
            "key_id": "rzp_test_placeholder",
            "plan_tier": target_plan.value,
            "mock_mode": True,
        }

    payload = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt_id,
        "notes": {"user_id": str(user_id), "plan_tier": target_plan.value},
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            RAZORPAY_ORDERS_URL,
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            json=payload,
        )
        response.raise_for_status()
        data = response.json()

    return {
        "order_id": data["id"],
        "amount": data["amount"],
        "currency": data["currency"],
        "key_id": settings.RAZORPAY_KEY_ID,
        "plan_tier": target_plan.value,
        "mock_mode": False,
    }

def verify_razorpay_signature(
    order_id: str, payment_id: str, signature: str
) -> bool:
    secret = settings.RAZORPAY_KEY_SECRET or "test_webhook_secret"
    message = f"{order_id}|{payment_id}".encode("utf-8")
    expected_signature = hmac.new(
        secret.encode("utf-8"), message, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected_signature, signature)