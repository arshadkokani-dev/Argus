import hashlib
import hmac
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import Base, get_db
from app.main import app

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture(autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)

client = TestClient(app)

def test_razorpay_order_and_signature_verification():
    # 1. Register & login user
    client.post(
        "/api/v1/auth/register",
        json={"email": "founder@argus.io", "password": "StrongPassword123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "founder@argus.io", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # 2. Create PRO order -> 49900 paise (₹499)
    order_res = client.post(
        "/api/v1/billing/create-order",
        json={"plan_tier": "PRO"},
        headers=headers,
    )
    assert order_res.status_code == 200
    order_data = order_res.json()
    assert order_data["amount"] == 49900
    order_id = order_data["order_id"]

    # 3. Forged payment signature -> blocked (400)
    bad_verify = client.post(
        "/api/v1/billing/verify",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": "pay_fake123",
            "razorpay_signature": "forged_signature_value",
            "plan_tier": "PRO",
        },
        headers=headers,
    )
    assert bad_verify.status_code == 400

    # 4. Valid HMAC signature -> upgrades user to PRO (200)
    payment_id = "pay_valid999"
    valid_sig = hmac.new(
        b"test_webhook_secret",
        f"{order_id}|{payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    good_verify = client.post(
        "/api/v1/billing/verify",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": valid_sig,
            "plan_tier": "PRO",
        },
        headers=headers,
    )
    assert good_verify.status_code == 200
    assert good_verify.json()["plan_tier"] == "PRO"