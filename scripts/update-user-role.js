const { createClient } = require('@supabase/supabase-js');
const { program } = require('commander');
const dotenv = require('dotenv');

dotenv.config();

const USER_ROLES = {
  DEMO_USER: 'demo',
  REGULAR_USER: 'regular'
};


const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function listUsers() {
  const { data: { users }, error } = await supabase.auth.admin.listUsers();

  if (error) {
    console.error('Error:', error.message);
    return;
  }

  users.forEach(user => {
    console.log(`
User ID: ${user.id}
Email: ${user.email}
Role: ${user.user_metadata?.role || 'none'}
Created: ${new Date(user.created_at).toLocaleDateString()}
--------------------`);
  });
}


async function updateUserRole(userId, role) {
  const validRoles = Object.values(USER_ROLES)

  if (!validRoles.includes(role)) {
    throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
  }

  const { data, error } = await supabase.auth.admin.updateUserById(
    userId,
    { user_metadata: { role: role } }
  );

  if (error) {
    console.error('Error:', error.message);
    return;
  }

  console.log(`Updated user ${userId} to role: ${role}`);
  console.log(data);
  return data;
}

program
  .name('update-user-role')
  .description('CLI to manage user roles in Supabase')
  .version('1.0.0');

program
  .command('list')
  .description('List all users and their roles')
  .action(async () => {
    try {
      await listUsers();
      process.exit(0);
    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

program
  .command('update')
  .description('Update a user\'s role')
  .argument('<userId>', 'The user ID to update')
  .argument('<role>', 'The new role (demo or regular)')
  .action(async (userId, role) => {
    try {
      await updateUserRole(userId, role);
      process.exit(0);
    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

program.parse();
