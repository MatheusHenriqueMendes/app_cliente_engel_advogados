import { NextResponse } from 'next/server';
import { sessionCookieName, sessionCookiePath } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookieName(), '', { path: sessionCookiePath(), maxAge: 0 });
  return response;
}
