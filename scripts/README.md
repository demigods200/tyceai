## Node Scripts to run manually

### List and update user metadata in Supabase Auth
Used to enable Feature Flag for Demo user.

List all users:
```bash
node update-user-role.js list
```

Update user role:
```bash
node update-user-role.js update "user_id" "role"
```
