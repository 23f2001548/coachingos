import { redirect } from 'next/navigation';

/** {slug}.ROOT/ → dashboard (which sends signed-out users to /login). */
export default function TenantHome() {
  redirect('/dashboard');
}
