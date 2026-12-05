/**
 * Creates the platform owner (super admin) and emails them an invite to set a password.
 *   npm run bootstrap:platform-owner -- --email you@example.com --name "Your Name"
 */
import { parseArgs } from './lib/args';
import { createServiceClient, run } from './lib/service-client';

run(async () => {
  const { email, name } = parseArgs(process.argv.slice(2), ['email', 'name']);
  const db = createServiceClient();

  const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(email.toLowerCase());
  if (inviteError) throw new Error(`Invite failed: ${inviteError.message}`);

  const { error: profileError } = await db.from('profiles').insert({
    id: invited.user.id,
    institute_id: null,
    role: 'platform_owner',
    full_name: name,
    email: email.toLowerCase(),
  });
  if (profileError) throw new Error(`Profile insert failed: ${profileError.message}`);

  const { error: auditError } = await db.from('audit_logs').insert({
    action: 'platform_owner.created',
    entity_type: 'profile',
    entity_id: invited.user.id,
    after: { email: email.toLowerCase() },
  });
  if (auditError) throw new Error(`Audit insert failed: ${auditError.message}`);

  console.log(`Platform owner ${email} invited.`);
});
