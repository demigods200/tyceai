from fastapi import APIRouter
from sqlalchemy import select

from app.db.models import User
from app.db.session import DatabaseSession
from app.models.user import OrganizationUser, OrganizationUsersResponse
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.email import extract_domain
from app.utils.users import DBUser

router = APIRouter(prefix="/user", tags=["user"], redirect_slashes=False)


@router.get("/", response_model=None)
async def get_or_create_db_user(
    db_user: DBUser,
):
    """
    Returns the authenticated user's details from the local database.
    The user record is automatically created or retrieved.
    """
    return db_user


# TODO: Will switch to a org_user model later
@router.get("/organization/users", response_model=OrganizationUsersResponse)
async def get_organization_users(
    db_user: DBUser,
    session: DatabaseSession,
):
    """
    Returns all users in the same organization as the authenticated user.
    Organization membership is determined by email domain.
    Returns empty list if user has a public email domain (gmail.com, etc.).
    """
    kb_service = KnowledgeBaseService()

    # Get or create organization for the user
    org = await kb_service.get_or_create_organization(session, db_user.id, db_user.email)

    # If no organization (public email domain), return empty list
    if not org:
        return OrganizationUsersResponse(users=[])

    # Query all users with the same email domain
    domain = extract_domain(db_user.email)
    if not domain:
        return OrganizationUsersResponse(users=[])

    # Get all users whose email ends with @{domain}
    stmt = (
        select(User)
        .distinct(User.email)  # DISTINCT ON (email)
        .where(User.email.like(f"%@{domain}"))
        .order_by(User.email, User.id)  # decides which row is kept
    )

    result = await session.execute(stmt)
    users = result.scalars().all()

    # Convert to response model
    org_users = [
        OrganizationUser(
            id=user.id,
            name=user.name,
            email=user.email,
        )
        for user in users
    ]

    return OrganizationUsersResponse(users=org_users)
