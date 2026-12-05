import type { Role } from './roles';
import type { SessionContext } from './session';

/** Who is asking, as the record rules need it (role decides scope; slug is the institute). */
export type Viewer = { userId: string; role: Role; slug: string };

export function toViewer(session: SessionContext, slug: string): Viewer {
  return { userId: session.userId, role: session.role, slug };
}
