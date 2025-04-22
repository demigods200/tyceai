from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from gotrue import User
from supabase import AuthApiError, Client, create_async_client

from config import settings


async def get_current_user(authorization: Annotated[str | None, Header()] = None):
    supabase = await create_async_client(settings.SUPABASE_URL, settings.SUPABASE_SECRET)
    if not authorization:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    [token_type, token] = authorization.split(" ")

    if token_type != "Bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    try:
        user = await supabase.auth.get_user(token)

        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    except AuthApiError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    return user.user


SupabaseUser = Annotated[User, Depends(get_current_user)]
