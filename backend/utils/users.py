import logging
from datetime import datetime, timezone
from typing import Annotated

import sentry_sdk
import stripe
from fastapi import Depends, Header, HTTPException, status
from gotrue import User
from supabase import AuthApiError, create_async_client

from config import settings
from db.models import CreditGranted, CreditType, GrantType
from db.models import User as DBUserModel
from db.session import DatabaseSession

logger = logging.getLogger(__name__)

stripe.api_key = settings.STRIPE_SECRET_KEY


async def get_supabase_user(authorization: Annotated[str | None, Header()] = None):
    supabase = await create_async_client(settings.SUPABASE_URL, settings.SUPABASE_SECRET)
    if not authorization:
        logger.error("No authorization header provided")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    [token_type, token] = authorization.split(" ")

    if token_type != "Bearer":
        logger.error("Invalid token type")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    try:
        user_response = await supabase.auth.get_user(token)
        user = user_response.user

        if not user:
            logger.error("No user found")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

        sentry_sdk.set_user(
            {
                "id": user.id,
                "email": user.email,
                # Only add additional fields that are necessary for debugging
            }
        )

    except AuthApiError:
        logger.error("AuthApiError")
        sentry_sdk.set_user(None)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    return user


SupabaseUser = Annotated[User, Depends(get_supabase_user)]


def create_stripe_customer_and_free_subscription(user: DBUserModel) -> tuple[stripe.Customer, stripe.Subscription]:
    logger.info(f"Creating Stripe customer and free subscription for user: {user.id}")
    customer = stripe.Customer.create(
        email=user.email,
        name=user.name or "",
        metadata={"user_id": str(user.id)},
    )

    # Subscribe to free plan
    subscription = stripe.Subscription.create(
        customer=customer.id,
        items=[{"price": settings.STRIPE_FREE_PRICE_ID}],
    )

    return customer, subscription


async def get_or_create_db_user(
    session: DatabaseSession,
    supabase_user: SupabaseUser,
) -> DBUserModel:
    """
    Retrieves a user from the database based on the Supabase user's ID.
    If the user does not exist, it creates a new user record.
    """
    db_user = await session.get(DBUserModel, supabase_user.id)
    if db_user:
        # Update user's name if they changed in Supabase
        if hasattr(supabase_user.user_metadata, "name") and db_user.name != supabase_user.user_metadata.name:
            db_user.name = supabase_user.user_metadata.name

        if session.is_modified(db_user):
            await session.commit()
            await session.refresh(db_user)
        return db_user
    else:
        logger.info(f"Creating new user: {supabase_user.id}")
        db_user = DBUserModel(
            id=supabase_user.id,
            email=supabase_user.email,
            name=getattr(supabase_user, "name", None),
        )

        customer, subscription = create_stripe_customer_and_free_subscription(db_user)
        db_user.stripe_customer_id = customer.id
        session.add(db_user)

        item = subscription["items"]["data"][0]
        period_start = datetime.fromtimestamp(item["current_period_start"], tz=timezone.utc)
        period_end = datetime.fromtimestamp(item["current_period_end"], tz=timezone.utc)

        credit = CreditGranted(
            user_id=db_user.id,
            amount=settings.FREE_PRICE_CREDITS,
            grant_type=GrantType.free,
            credit_type=CreditType.chat,
            period_start=period_start,
            period_end=period_end,
        )
        session.add(credit)

        await session.commit()
        await session.refresh(db_user)

        return db_user


async def get_db_user(
    session: DatabaseSession,
    supabase_user: SupabaseUser,
) -> DBUserModel:
    """
    FastAPI dependency that authenticates a Supabase user and returns
    the corresponding user record from the local database, creating it if necessary.
    """
    return await get_or_create_db_user(session, supabase_user)


DBUser = Annotated[DBUserModel, Depends(get_db_user)]
