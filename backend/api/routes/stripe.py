import logging
from datetime import datetime, timezone

import sentry_sdk
import stripe
from fastapi import APIRouter, Body, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select

from config import settings
from db.models import CreditGranted, CreditType, GrantType, User
from db.session import DatabaseSession
from utils.users import SupabaseUser

router = APIRouter(prefix="/stripe", tags=["stripe"], redirect_slashes=False)

stripe.api_key = settings.STRIPE_SECRET_KEY
stripe.api_version = settings.STRIPE_API_VERSION

logger = logging.getLogger(__name__)


@router.post("/create-checkout-session")
async def create_checkout_session(
    current_user: SupabaseUser,
    session: DatabaseSession,
    quantity: int = Body(1, embed=True),
):
    # Fetch user from DB
    user = await session.get(User, current_user.id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Create Stripe customer if not exists
    if not user.stripe_customer_id:
        customer = stripe.Customer.create(
            email=user.email,
            name=user.name or "",
            metadata={"user_id": str(user.id)},
        )
        user.stripe_customer_id = customer.id
        await session.commit()
    else:
        customer = stripe.Customer.retrieve(user.stripe_customer_id)

    # Create Checkout Session
    try:
        checkout_session = stripe.checkout.Session.create(
            customer=customer.id,
            payment_method_types=["card"],
            line_items=[
                {
                    "price": settings.STRIPE_PAID_PRICE_ID,
                    "quantity": quantity,
                }
            ],
            mode="subscription",
            success_url=settings.allowed_origins[0] + "/profile?success=true",
            cancel_url=settings.allowed_origins[0] + "/profile?canceled=true",
        )
        return {"url": checkout_session.url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/webhook")
async def stripe_webhook(request: Request, session: DatabaseSession):
    """Run `stripe listen --forward-to localhost:8000/stripe/webhook` to test webhook locally."""
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    try:
        event = stripe.Webhook.construct_event(payload, sig_header, settings.STRIPE_WEBHOOK_SECRET)
    except Exception as e:
        return JSONResponse(status_code=400, content={"error": str(e)})

    logger.info(f"Webhook event: {event['type']}")

    # 'invoice.paid' is triggered when a payment is made on the Invoice
    # catch only paid invoices, even though `invoice.paid` might be triggered for $0 subscription too
    if event["type"] == "invoice.paid":
        invoice = event["data"]["object"]
        customer_id = invoice["customer"]
        # Find user by stripe_customer_id
        user = await session.scalar(select(User).where(User.stripe_customer_id == customer_id))
        if user:
            line = invoice["lines"]["data"][0]
            quantity = line["quantity"]
            price_id = line["pricing"]["price_details"]["price"]
            if price_id == settings.STRIPE_FREE_PRICE_ID:
                amount = settings.FREE_PRICE_CREDITS * quantity
                grant_type = GrantType.free
            else:
                amount = settings.PAID_PRICE_CREDITS * quantity
                grant_type = GrantType.paid
            period_start = datetime.fromtimestamp(line["period"]["start"], tz=timezone.utc)
            period_end = datetime.fromtimestamp(line["period"]["end"], tz=timezone.utc)

            # Check if credit already exists
            existing_credit = await session.scalar(
                select(CreditGranted).where(
                    CreditGranted.user_id == str(user.id),
                    CreditGranted.period_start == period_start,
                    CreditGranted.period_end == period_end,
                    CreditGranted.credit_type == CreditType.chat,
                )
            )

            if not existing_credit:
                credit = CreditGranted(
                    user_id=str(user.id),
                    amount=amount,
                    grant_type=grant_type,
                    credit_type=CreditType.chat,
                    period_start=period_start,
                    period_end=period_end,
                )
                session.add(credit)
                await session.commit()
                logger.info(f"Granted {amount} credits via webhook to user {user.id}")
        else:
            logger.error(f"User not found for customer_id: {customer_id}, couldn't assign CreditGrant!")
            sentry_sdk.capture_message(
                f"User not found for customer_id: {customer_id}, could not assign CreditGrant on invoice.paid event!"
            )

    # Handle free $0 subscription updates
    # TODO: test thoroughly and handle edge cases
    elif event["type"] == "customer.subscription.updated":
        invoice = event["data"]["object"]
        customer_id = invoice["customer"]
        # Find user by stripe_customer_id
        user = await session.scalar(select(User).where(User.stripe_customer_id == customer_id))
        if user:
            line = invoice["lines"]["data"][0]
            quantity = line["quantity"]
            price_id = line["pricing"]["price_details"]["price"]
            if price_id == settings.STRIPE_FREE_PRICE_ID:
                amount = settings.FREE_PRICE_CREDITS * quantity
                grant_type = GrantType.free
            else:
                amount = settings.PAID_PRICE_CREDITS * quantity
                grant_type = GrantType.paid
                return JSONResponse(status_code=200, content={"status": "success"})
            period_start = datetime.fromtimestamp(line["period"]["start"], tz=timezone.utc)
            period_end = datetime.fromtimestamp(line["period"]["end"], tz=timezone.utc)

            # Check if credit already exists
            existing_credit = await session.scalar(
                select(CreditGranted).where(
                    CreditGranted.user_id == str(user.id),
                    CreditGranted.period_start == period_start,
                    CreditGranted.period_end == period_end,
                    CreditGranted.credit_type == CreditType.chat,
                )
            )

            if not existing_credit:
                credit = CreditGranted(
                    user_id=str(user.id),
                    amount=amount,
                    grant_type=grant_type,
                    credit_type=CreditType.chat,
                    period_start=period_start,
                    period_end=period_end,
                )

                session.add(credit)
                await session.commit()
                logger.info(f"Granted {amount} credits via webhook to user {user.id}")
            else:
                logger.info(f"Credit already exists for user {user.id} subscription period")
        else:
            logger.error(f"User not found for customer_id: {customer_id} in subscription.")

    return JSONResponse(status_code=200, content={"status": "success"})


@router.get("/has-active-subscription")
async def has_active_subscription(
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    user = await session.get(User, current_user.id)
    if not user or not user.stripe_customer_id:
        return {
            "active": False,
            "canceled": False,
            "cancel_at": None,
            "subscription_type": None,
        }

    subscriptions = stripe.Subscription.list(customer=user.stripe_customer_id, status="all")
    if subscriptions.data:
        sub = subscriptions.data[0]
        is_active = sub.status in ["active", "trialing"]
        canceled = sub.cancel_at_period_end
        cancel_at = sub.cancel_at  # Unix timestamp or None

        subscription_type = None
        if sub["items"]["data"]:
            price_id = sub["items"]["data"][0]["price"]["id"]
            if price_id == settings.STRIPE_FREE_PRICE_ID:
                subscription_type = "free"
            else:
                subscription_type = "paid"

        return {
            "active": is_active,
            "canceled": canceled,
            "cancel_at": cancel_at,
            "subscription_type": subscription_type,
        }
    return {
        "active": False,
        "canceled": False,
        "cancel_at": None,
        "subscription_type": None,
    }


@router.post("/create-customer-portal-session")
async def create_customer_portal_session(
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    user = await session.get(User, current_user.id)
    if not user or not user.stripe_customer_id:
        raise HTTPException(status_code=404, detail="User not found or not a Stripe customer")

    try:
        portal_session = stripe.billing_portal.Session.create(
            customer=user.stripe_customer_id, return_url=settings.allowed_origins[0] + "/profile"
        )
        return {"url": portal_session.url}
    except Exception as e:
        logger.error(f"Error creating portal session: {e}")
        raise HTTPException(status_code=500, detail=str(e))
