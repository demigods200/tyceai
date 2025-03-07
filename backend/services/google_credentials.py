from google.oauth2.credentials import Credentials

# Simple in-memory storage for testing
_credentials_store: dict[str, Credentials] = {}

def get_user_credentials(user_id: str) -> Credentials | None:
    """Get Google credentials from memory storage"""
    return _credentials_store.get(user_id)

def save_user_credentials(user_id: str, credentials: Credentials):
    """Save Google credentials to memory storage"""
    _credentials_store[user_id] = credentials
