import type { Role } from './roles';

/** Who is asking, as the record rules need it (role decides scope; slug is the institute). */
export type Viewer = { userId: string; role: Role; slug: string };
