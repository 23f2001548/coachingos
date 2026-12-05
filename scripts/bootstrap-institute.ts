/**
 * Creates an institute and invites its first owner (pilot onboarding until the M8 admin panel exists).
 *   npm run bootstrap:institute -- --slug abc --name "ABC Classes" --owner-email o@abc.in --owner-name "Owner"
 */
import { SLUG_PATTERN, RESERVED_SUBDOMAINS } from '../src/lib/tenant/host';
import { parseArgs } from './lib/args';
import { createServiceClient, run } from './lib/service-client';

run(async () => {
  const args = parseArgs(process.argv.slice(2), ['slug', 'name', 'owner-email', 'owner-name']);
  const slug = args.slug.toLowerCase();
  if (!SLUG_PATTERN.test(slug) || (RESERVED_SUBDOMAINS as readonly string[]).includes(slug)) {
    throw new Error(`Invalid slug "${slug}": 3–32 lowercase letters, digits or inner hyphens, not reserved`);
  }
  const ownerEmail = args['owner-email'].toLowerCase();
  const root = process.env.APP_ROOT_DOMAIN || 'localhost:3000';
  const db = createServiceClient();

  const { data: institute, error: instituteError } = await db
    .from('institutes')
    .insert({ slug, name: args.name })
    .select('id')
    .single();
  if (instituteError) throw new Error(`Institute insert failed: ${instituteError.message}`);

  const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(ownerEmail, {
    redirectTo: `${root.startsWith('localhost') ? 'http' : 'https'}://${slug}.${root}/login`,
  });
  if (inviteError) throw new Error(`Owner invite failed: ${inviteError.message}`);

  const { error: profileError } = await db.from('profiles').insert({
    id: invited.user.id,
    institute_id: institute.id,
    role: 'owner',
    full_name: args['owner-name'],
    email: ownerEmail,
  });
  if (profileError) throw new Error(`Owner profile insert failed: ${profileError.message}`);

  const { error: auditError } = await db.from('audit_logs').insert({
    institute_id: institute.id,
    action: 'institute.created',
    entity_type: 'institute',
    entity_id: institute.id,
    after: { slug, name: args.name, owner_email: ownerEmail },
  });
  if (auditError) throw new Error(`Audit insert failed: ${auditError.message}`);

  console.log(`Institute ${slug} created; owner ${ownerEmail} invited.`);
});
