from fastapi import APIRouter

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
