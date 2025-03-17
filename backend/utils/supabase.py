from typing import Annotated
from gotrue import User
from supabase import create_client, Client
from fastapi import Depends, HTTPException, Header, status

from config import settings

supabase: Client = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_SECRET
)

def get_current_user(authorization: Annotated[str | None, Header()] = None):
    if not authorization:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    [token_type, token] = authorization.split(" ")

    if token_type != "Bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    user = supabase.auth.get_user(token)

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)

    return user.user


SupabaseUser = Annotated[User, Depends(get_current_user)]
