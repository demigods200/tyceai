import os
from supabase import create_client, Client
from typing import Dict
import json
import csv


def fetch_supabase_users():
    """
    Fetches all user emails and names from Supabase Auth and saves them to a CSV file.
    De-duplicates emails before saving.
    """
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_secret = os.environ.get("SUPABASE_SECRET")

    if not supabase_url or not supabase_secret:
        raise ValueError("SUPABASE_URL and SUPABASE_SECRET environment variables must be set")

    supabase: Client = create_client(supabase_url, supabase_secret)

    print("Fetching users from Supabase Auth...")

    users_dict: Dict[str, str] = {}
    page = 1
    per_page = 1000

    try:
        response = supabase.auth.admin.list_users(page=page, per_page=per_page)

        if hasattr(response, 'users'):
            users = response.users
        elif isinstance(response, list):
            users = response
        else:
            users = response

        for user in users:
            email = None
            name = ""

            if hasattr(user, 'email'):
                email = user.email
                user_metadata = getattr(user, 'user_metadata', {}) or {}
                name = user_metadata.get('full_name') or user_metadata.get('name') or ""
            elif isinstance(user, dict):
                email = user.get('email')
                user_metadata = user.get('user_metadata', {}) or {}
                name = user_metadata.get('full_name') or user_metadata.get('name') or ""

            if email and email not in users_dict:
                users_dict[email] = name

        print(f"Fetched {len(users)} users")
        print(f"Found {len(users_dict)} unique emails")

    except Exception as e:
        print(f"Error fetching users: {e}")
        raise

    output_file = "supabase_users.csv"

    sorted_users = sorted(users_dict.items(), key=lambda x: x[0])

    with open(output_file, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["Name", "Email"])
        for email, name in sorted_users:
            writer.writerow([name, email])

    print(f"\nSuccessfully saved {len(sorted_users)} unique users to {output_file}")

    metadata = {
        "total_users": len(users),
        "unique_emails": len(sorted_users),
        "duplicates_removed": len(users) - len(sorted_users)
    }

    metadata_file = "supabase_users_metadata.json"
    with open(metadata_file, "w") as f:
        json.dump(metadata, f, indent=2)

    print(f"Metadata saved to {metadata_file}")


if __name__ == "__main__":
    fetch_supabase_users()
