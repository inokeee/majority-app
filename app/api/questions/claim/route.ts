import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: '無効なセッションです' }, { status: 401 });
    }

    const body = await request.json();
    const questionIds = Array.isArray(body?.questionIds)
      ? body.questionIds.filter((id: unknown) => typeof id === 'string' && id.length > 0)
      : [];

    if (questionIds.length === 0) {
      return NextResponse.json({ success: true, claimedCount: 0 });
    }

    const { data, error } = await supabase
      .from('questions')
      .update({ user_id: user.id })
      .in('id', questionIds)
      .is('user_id', null)
      .select('id');

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, claimedCount: data?.length || 0 });
  } catch (error: any) {
    console.error('投稿紐づけエラー:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}