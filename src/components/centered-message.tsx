import type { ReactNode } from 'react';

/** Full-screen title + body, used for 404 / suspended / forbidden states. */
export function CenteredMessage({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {body ? <p className="text-zinc-700 dark:text-zinc-300">{body}</p> : null}
      {children}
    </main>
  );
}
