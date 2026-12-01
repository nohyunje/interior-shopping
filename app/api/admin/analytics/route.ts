import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { hasSupabaseConfig, readAnalyticsReport } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  const days = new URL(request.url).searchParams.get('days') || '7';
  if (days !== '7' && days !== '30') {
    return NextResponse.json({ error: 'invalid_period' }, { status: 400, headers });
  }
  if (!hasSupabaseConfig()) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503, headers });
  }
  try {
    return NextResponse.json(await readAnalyticsReport(Number(days)), { headers });
  } catch {
    return NextResponse.json({ error: 'report_unavailable' }, { status: 503, headers });
  }
}
