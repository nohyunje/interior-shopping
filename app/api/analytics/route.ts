import { NextResponse } from 'next/server';
import { parseAnalyticsEvent } from '@/lib/analytics';
import { hasSupabaseConfig, recordAnalyticsEvent } from '@/lib/supabase';

function isSameSiteRequest(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      (url.host === request.headers.get('host') || url.origin === new URL(request.url).origin);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameSiteRequest(request)) {
    return new Response(null, { status: 403 });
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return new Response(null, { status: 415 });
  }
  if (process.env.VERCEL_ENV === 'preview' || process.env.NEXT_PUBLIC_ROOMVIEW_PREVIEW === '1') {
    return new Response(null, { status: 204 });
  }
  if (Number(request.headers.get('content-length')) > 2048) {
    return new Response(null, { status: 413 });
  }

  const parsed = await request.text().then(body => body.length <= 2048 ? JSON.parse(body) as unknown : null)
    .catch(() => null);
  const event = parseAnalyticsEvent(parsed);
  if (!event) return NextResponse.json({ error: 'invalid_event' }, { status: 400 });
  if (!hasSupabaseConfig()) return new Response(null, { status: 503 });

  try {
    const result = await recordAnalyticsEvent(event);
    return new Response(null, { status: result === 'limited' ? 429 : 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
