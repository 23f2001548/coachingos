import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { appRootDomain } from '@/lib/env';
import { parseHost, resolveRewrite } from '@/lib/tenant/host';

/** A path with no route, so Next renders its 404 with a real 404 status. */
const NOT_FOUND_PATH = '/__not-found';

export async function proxy(request: NextRequest) {
  const target = parseHost(request.headers.get('host'), appRootDomain());
  const decision = resolveRewrite(request.nextUrl.pathname, target);

  if (decision.type === 'not-found') {
    return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
  }

  const destination = request.nextUrl.clone();
  if (decision.type === 'rewrite') destination.pathname = decision.pathname;

  const makeResponse = () =>
    decision.type === 'rewrite' ? NextResponse.rewrite(destination, { request }) : NextResponse.next({ request });

  let response = makeResponse();
  if (target.kind !== 'tenant' && target.kind !== 'platform') return response;

  // Refresh the Supabase session cookie before any page renders (@supabase/ssr pattern).
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = makeResponse();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [header, value] of Object.entries(headers ?? {})) response.headers.set(header, value);
      },
    },
  });

  try {
    await supabase.auth.getClaims();
  } catch {
    // Auth server unreachable: pages fall back to signed-out behaviour; never block the request here.
  }

  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
