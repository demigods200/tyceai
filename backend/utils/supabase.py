from typing import Annotated
from gotrue import User
from supabase import create_client, Client
from fastapi import Depends, Header

from config import settings

supabase: Client = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_SECRET
)

def get_current_user(authorization: Annotated[str | None, Header()] = None):
    if not authorization:
        return None

    [token_type, token] = authorization.split(" ")

    if token_type != "Bearer":
        return None

    user = supabase.auth.get_user(token)

    if not user:
        return None

    return user.user


SupabaseUser = Annotated[User | None, Depends(get_current_user)]
