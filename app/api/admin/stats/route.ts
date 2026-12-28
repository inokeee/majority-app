import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function getAdminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

function getJstStartIso(): { dateStr: string; startIso: string } {
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return { dateStr, startIso: `${dateStr}T00:00:00+09:00` };
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace(/^Bearer\s+/i, '');
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  const email = userData?.user?.email?.toLowerCase();
  if (authError || !email || !getAdminEmails().has(email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { dateStr, startIso } = getJstStartIso();

  const [visitsRes, votesRes, signupsRes, questionsRes] = await Promise.all([
    supabaseAdmin
      .from('visit_logs')
      .select('*', { count: 'exact', head: true })
      .eq('visited_date', dateStr),
    supabaseAdmin
      .from('user_votes')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', startIso),
    supabaseAdmin
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', startIso),
    supabaseAdmin
      .from('questions')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', startIso),
  ]);

  return NextResponse.json({
    date: dateStr,
    updatedAt: new Date().toISOString(),
    todayVisits: visitsRes.count ?? 0,
    todayVotes: votesRes.count ?? 0,
    todaySignups: signupsRes.count ?? 0,
    todayQuestions: questionsRes.count ?? 0,
  });
}