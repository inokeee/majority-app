import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function getJstDateString(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function POST(req: NextRequest) {
  try {
    const { visitorId, userId, path } = await req.json();
    if (!visitorId || typeof visitorId !== 'string') {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const visitedDate = getJstDateString();
    const { error } = await supabaseAdmin.from('visit_logs').upsert(
      {
        visitor_id: visitorId.slice(0, 128),
        user_id: typeof userId === 'string' ? userId : null,
        path: typeof path === 'string' ? path.slice(0, 100) : '/',
        visited_date: visitedDate,
      },
      { onConflict: 'visitor_id,visited_date', ignoreDuplicates: true }
    );

    if (error) {
      console.error('track-visit error:', error);
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}