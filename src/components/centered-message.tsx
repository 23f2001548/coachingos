import type { ReactNode } from 'react';

/** Full-screen title + body, used for 404 / suspended / forbidden states. */
export function CenteredMessage({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-[28px] font-medium leading-[1.15] text-fg">{title}</h1>
      {body ? <p className="text-fg-2">{body}</p> : null}
      {children}
    </main>
  );
}
