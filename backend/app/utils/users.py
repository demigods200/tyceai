import logging
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Annotated
from uuid import UUID

import boto3
import sentry_sdk
import stripe
from cachetools import TTLCache
from fastapi import Depends, Header, HTTPException, Request, UploadFile, status
from gotrue import User
from logfire import no_auto_trace
from supabase import AuthApiError

from app.config import settings
from app.db.models import CreditGranted, CreditType, GrantType, Prompt
from app.db.models import User as DBUserModel
from app.db.session import DatabaseSession
from app.models.s3 import S3Folder
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.clients import get_supabase_client
from app.utils.constants import TYCE_CREDIT_GRANT, VALID_PROMO_CODES

logger = logging.getLogger(__name__)

stripe.api_key = settings.STRIPE_SECRET_KEY
stripe.api_version = settings.STRIPE_API_VERSION

# User cache to prevent database connection pool exhaustion because user is fetched on
# almost every request to the backend.
user_cache: TTLCache = TTLCache(maxsize=1000, ttl=60)


def invalidate_user_cache(user_id: UUID | str) -> None:
    """Invalidate cached user data when user is updated."""
    try:
        user_cache.pop(str(user_id), None)
        logger.debug(f"Invalidated cache for user {user_id}")
    except Exception as e:
        logger.warning(f"Failed to invalidate user cache for {user_id}: {e}")


def extract_domain(email: str) -> str | None:
    """Extract and normalize domain from email address."""
    if not email or "@" not in email:
        return None
    return email.split("@")[1].lower()


@no_auto_trace
async def get_supabase_user(authorization: Annotated[str | None, Header()] = None):
    if not authorization:
        logger.error("No authorization header provided")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    [token_type, token] = authorization.split(" ")

    if token_type != "Bearer":
        logger.error("Invalid token type")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    try:
        supabase_client = await get_supabase_client()
        user_response = await supabase_client.auth.get_user(token)
        user = user_response.user

        if not user:
            logger.error("No user found")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

        sentry_sdk.set_user(
            {
                "id": user.id,
                # Only add additional fields that are necessary for debugging
            }
        )

    except AuthApiError as e:
        logger.error(f"AuthApiError: {e}")
        sentry_sdk.set_user(None)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    return user


SupabaseUser = Annotated[User, Depends(get_supabase_user)]


async def create_predefined_prompts(session: DatabaseSession, db_user: DBUserModel):
    """Create predefined prompts for a new user."""
    # TODO: add predefined prompts for a new user
    pass


async def upload_onboarding_documents(db_user):
    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )
    bucket = settings.s3_bucket_name
    onboarding_prefix = f"{S3Folder.MISC.value}/onboarding/"
    user_id = db_user.id
    kb_service = KnowledgeBaseService()

    response = s3_client.list_objects_v2(Bucket=bucket, Prefix=onboarding_prefix)

    if "Contents" not in response:
        logger.error("No onboarding files found in S3")
        sentry_sdk.capture_exception(Exception("No onboarding files found in S3"))
        return

    for obj in response["Contents"]:
        key = obj["Key"]
        logger.info(f"Document: {key}")
        if key.endswith("/"):
            continue  # skip folders

        response = s3_client.get_object(Bucket=bucket, Key=key)
        file_content = response["Body"].read()
        key_path = Path(key)
        onboarding_prefix_path = Path(onboarding_prefix)
        filename = key_path.name
        relative_path = key_path.relative_to(onboarding_prefix_path)
        folder_path = str(Path(S3Folder.DOCUMENTS.value) / relative_path.parent)

        upload_file = UploadFile(filename=filename, file=BytesIO(file_content))

        try:
            document = await kb_service.upload_and_ingest_document(
                document_id=None,
                user_id=user_id,
                folder_path=folder_path,
                file=upload_file,
            )
            logger.info(
                f"Uploaded and scheduled ingestion for onboarding file: {key} -> {document.id} ({document.virtual_path})"
            )
        except Exception as e:
            logger.error(f"Failed to upload/ingest onboarding file {key} for user {user_id}: {e}", exc_info=True)


async def get_or_create_db_user(
    session: DatabaseSession,
    supabase_user: SupabaseUser,
    request: Request,
) -> DBUserModel:
    """
    FastAPI dependency that authenticates a Supabase user and returns
    the corresponding user record from the local database, creating it if necessary.
    Uses caching to reduce database connection pool usage.
    """
    user_id_str = str(supabase_user.id)
    promo_code = request.query_params.get("promo_code")

    # Check cache if user is in cache first
    if user_id_str in user_cache:
        cached_user = user_cache[user_id_str]
        # Merge the cached object into the current session to avoid DetachedInstanceError
        db_user = await session.merge(cached_user)
        return db_user

    db_user = await session.get(DBUserModel, supabase_user.id)
    if db_user:
        # Update user's name if they changed in Supabase
        if hasattr(supabase_user.user_metadata, "name") and db_user.name != supabase_user.user_metadata.name:
            db_user.name = supabase_user.user_metadata.name

        if session.is_modified(db_user):
            await session.commit()
            await session.refresh(db_user)
            invalidate_user_cache(user_id_str)  # Invalidate cache since user was updated

        user_cache[user_id_str] = db_user
        return db_user
    else:
        logger.info(f"Creating new user on signup: {supabase_user.id}, promo_code: {promo_code}")

        credit_amount = settings.FREE_PRICE_CREDITS

        if promo_code and promo_code in VALID_PROMO_CODES:
            credit_amount = VALID_PROMO_CODES[promo_code]
            logger.info(f"Valid promo code {promo_code} applied, granting {credit_amount} credits")

        if supabase_user.email.endswith("@tyce.io") or supabase_user.email.endswith("@tyce.ai"):
            credit_amount = TYCE_CREDIT_GRANT
            logger.info(f"User is from Tyce, granting {credit_amount} credits")

        db_user = DBUserModel(
            id=supabase_user.id,
            email=supabase_user.email,
            name=getattr(supabase_user, "name", None),
            promo_code=promo_code,
        )
        session.add(db_user)
        await session.commit()  # Commit immediately after adding the user to avoid race conditions
        await session.refresh(db_user)

        customer = stripe.Customer.create(
            email=db_user.email,
            name=db_user.name or "",
            metadata={"user_id": str(db_user.id)},
        )
        db_user.stripe_customer_id = customer.id

        # Subscribe to free plan
        subscription = stripe.Subscription.create(
            customer=customer.id,
            items=[{"price": settings.STRIPE_FREE_PRICE_ID}],
        )

        # Grant credit, the /stripe/webhook should not be create duplicate credit grant
        item = subscription["items"]["data"][0]
        period_start = datetime.fromtimestamp(item["current_period_start"], tz=timezone.utc)
        period_end = datetime.fromtimestamp(item["current_period_end"], tz=timezone.utc)
        credit = CreditGranted(
            user_id=db_user.id,
            amount=credit_amount,
            grant_type=GrantType.free,
            credit_type=CreditType.chat,
            period_start=period_start,
            period_end=period_end,
        )
        session.add(credit)

        await session.commit()
        await session.refresh(db_user)

        await create_predefined_prompts(session, db_user)
        await upload_onboarding_documents(db_user)

        user_cache[user_id_str] = db_user
        return db_user


async def get_db_user(
    session: DatabaseSession,
    supabase_user: SupabaseUser,
    request: Request,
) -> DBUserModel:
    """
    FastAPI dependency that authenticates a Supabase user and returns
    the corresponding user record from the local database, creating it if necessary.
    """
    return await get_or_create_db_user(session, supabase_user, request)


DBUser = Annotated[DBUserModel, Depends(get_db_user)]
