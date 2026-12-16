'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Sparkles, UserPlus, ArrowRight } from 'lucide-react';

const PENDING_QUESTIONS_KEY = 'commoniche_pending_question_ids';

export default function CreateQuestion() {
  const router = useRouter();
  const mainRef = useRef<HTMLElement | null>(null);
  const [title, setTitle] = useState('');
  const [agreeLabel, setAgreeLabel] = useState('');
  const [disagreeLabel, setDisagreeLabel] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 未ログイン投稿後のアカウント作成催促画面用
  const [createdQuestionId, setCreatedQuestionId] = useState<string | null>(null);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('textarea, input')) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !agreeLabel.trim() || !disagreeLabel.trim() || isSubmitting) return;

    setIsSubmitting(true);
    const { data: { session } } = await supabase.auth.getSession();
    const currentUid = session?.user?.id || null;

    try {
      const response = await fetch('/api/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.trim(),
          agree_label: agreeLabel.trim(),
          disagree_label: disagreeLabel.trim(),
          category: 'general',
          user_id: currentUid,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '投稿に失敗しました');
      }

      if (result.data) {
        if (!currentUid) {
          if (result.data.id) {
            try {
              const raw = localStorage.getItem(PENDING_QUESTIONS_KEY);
              const parsed = raw ? JSON.parse(raw) : [];
              const list: string[] = Array.isArray(parsed) ? parsed : [];
              if (!list.includes(result.data.id)) {
                list.push(result.data.id);
                localStorage.setItem(PENDING_QUESTIONS_KEY, JSON.stringify(list));
              }
            } catch {}
          }
          // すぐログイン画面へ飛ばさず、アカウント作成を促す画面を表示
          setCreatedQuestionId(result.data.id || null);
          setShowSignupPrompt(true);
          return;
        }

        router.push(`/?focus=${result.data.id}`);
      }
    } catch (error: any) {
      console.error('エラー:', error);
      alert(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const signupHref = createdQuestionId
    ? `/auth?mode=signup&from=create&questionId=${createdQuestionId}`
    : '/auth?mode=signup&from=create';

  const feedHref = createdQuestionId
    ? `/?focus=${createdQuestionId}`
    : '/';

  return (
    <main
      ref={mainRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center justify-center p-4 pb-24 font-sans select-none"
    >
      {showSignupPrompt ? (
        <div className="w-full max-w-sm bg-slate-900/95 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto text-indigo-400">
            <Sparkles className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <h1 className="text-base font-black text-white">
              お題を投稿しました！
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              アカウントを作成すると、今投稿したお題に対するみんなの回答が見られます！
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              投稿したお題はアカウント作成後にあなたの投稿として引き継がれます。
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <Link
              href={signupHref}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black rounded-2xl text-xs shadow-lg transition flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>アカウントを作成する</span>
            </Link>

            <Link
              href={feedHref}
              className="w-full py-2.5 bg-slate-800/80 hover:bg-slate-800 text-slate-300 font-bold rounded-2xl text-xs transition flex items-center justify-center gap-1"
            >
              <span>あとで（閲覧画面へ進む）</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-base font-black text-white">お題を作成する</h1>
            <p className="text-[11px] text-slate-400">気になる2択を投稿してみんなの意見を聞いてみよう！</p>
          </div>

          {/* 質問内容 */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400">お題（質問内容）</label>
            <textarea
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例: このアプリ、面白い？"
              rows={3}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* 選択肢 A / B */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-emerald-400">⭕ 選択肢 A (賛成側)</label>
              <input
                type="text"
                value={agreeLabel}
                onChange={(e) => setAgreeLabel(e.target.value)}
                placeholder="例: 面白い！"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-rose-400">❌ 選択肢 B (反対側)</label>
              <input
                type="text"
                value={disagreeLabel}
                onChange={(e) => setDisagreeLabel(e.target.value)}
                placeholder="例: 面白くない..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* 投稿ボタン */}
          <button
            type="submit"
            disabled={!title.trim() || !agreeLabel.trim() || !disagreeLabel.trim() || isSubmitting}
            className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 text-white font-black rounded-2xl text-xs shadow-lg transition flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isSubmitting ? 'お題を投稿中...' : 'お題を投稿する！'}</span>
          </button>
        </form>
      )}
    </main>
  );
}