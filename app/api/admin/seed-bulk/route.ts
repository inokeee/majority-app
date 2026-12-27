import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

interface SeedItem {
  title: string;
  agree_label: string;
  disagree_label: string;
  agree_count?: number;
  disagree_count?: number;
  agree_comments?: string[];
  disagree_comments?: string[];
  quote_text?: string;
  source_url?: string;
  category?: string;
}

export async function POST(req: NextRequest) {
  try {
    const secret = req.headers.get('x-admin-secret');
    const expectedSecret = process.env.ADMIN_SEED_SECRET;

    if (!expectedSecret || secret !== expectedSecret) {
      return NextResponse.json({ error: '認証エラー：合言葉が一致しません' }, { status: 401 });
    }

    const seedUserId = process.env.ADMIN_SEED_USER_ID?.trim();
    if (!seedUserId) {
      return NextResponse.json(
        { error: 'ADMIN_SEED_USER_ID が未設定のためコメントを登録できません' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const rawItems = Array.isArray(body) ? body : body?.items;

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return NextResponse.json({ error: 'JSONの配列が空か、形式が正しくありません' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseKey = serviceRoleKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'Supabaseの環境変数が不足しています' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const created: {
      id: string;
      title: string;
      agree_label: string;
      disagree_label: string;
      quote_text: string;
      source_url: string;
    }[] = [];
    const commentErrors: { questionId: string; message: string }[] = [];
    let insertedCommentsCount = 0;

    for (const item of rawItems as SeedItem[]) {
      if (!item.title?.trim() || !item.agree_label?.trim() || !item.disagree_label?.trim()) {
        continue;
      }

      const agreeCount = Math.max(0, Number(item.agree_count ?? 12));
      const disagreeCount = Math.max(0, Number(item.disagree_count ?? 10));

      const { data: qData, error: qError } = await supabase
        .from('questions')
        .insert([
          {
            title: item.title.trim(),
            agree_label: item.agree_label.trim(),
            disagree_label: item.disagree_label.trim(),
            agree_count: agreeCount,
            disagree_count: disagreeCount,
            category: item.category || 'general',
            user_id: seedUserId,
          },
        ])
        .select('id, title, agree_label, disagree_label')
        .single();

      if (qError || !qData) {
        console.error('question insert error:', qError);
        continue;
      }

      const commentsToInsert: {
        question_id: string;
        user_id: string;
        content: string;
        choice: 'agree' | 'disagree';
        likes_count: number;
      }[] = [];

      if (Array.isArray(item.agree_comments)) {
        item.agree_comments
          .filter((c) => typeof c === 'string' && c.trim().length > 0)
          .forEach((content) => {
            commentsToInsert.push({
              question_id: qData.id,
              user_id: seedUserId,
              content: content.trim(),
              choice: 'agree',
              likes_count: Math.floor(Math.random() * 5) + 1,
            });
          });
      }

      if (Array.isArray(item.disagree_comments)) {
        item.disagree_comments
          .filter((c) => typeof c === 'string' && c.trim().length > 0)
          .forEach((content) => {
            commentsToInsert.push({
              question_id: qData.id,
              user_id: seedUserId,
              content: content.trim(),
              choice: 'disagree',
              likes_count: Math.floor(Math.random() * 5) + 1,
            });
          });
      }

      if (commentsToInsert.length > 0) {
        const { data: cData, error: cError } = await supabase
          .from('comments')
          .insert(commentsToInsert)
          .select('id');

        if (cError) {
          console.error('comments insert error:', cError);
          commentErrors.push({ questionId: qData.id, message: cError.message });
        } else {
          insertedCommentsCount += cData?.length || 0;
        }
      }

      created.push({
        ...qData,
        quote_text: typeof item.quote_text === 'string' ? item.quote_text.trim() : '',
        source_url: typeof item.source_url === 'string' ? item.source_url.trim() : '',
      });
    }

    return NextResponse.json({
      created,
      count: created.length,
      insertedCommentsCount,
      commentErrors,
      usedServiceRole: Boolean(serviceRoleKey),
    });
  } catch (err: any) {
    console.error('seed-bulk error:', err);
    return NextResponse.json({ error: err?.message || 'サーバーエラーが発生しました' }, { status: 500 });
  }
}