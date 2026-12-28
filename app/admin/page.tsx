'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { RefreshCw, Share2, Sparkles, ShieldAlert, Check } from 'lucide-react';

interface AdminStats {
  date: string;
  updatedAt: string;
  todayVisits: number;
  todayVotes: number;
  todaySignups: number;
  todayQuestions: number;
}

export default function AdminDashboardPage() {
  const [status, setStatus] = useState<'loading' | 'unauthorized' | 'ready'>('loading');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadStats = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setStatus('unauthorized');
      setRefreshing(false);
      return;
    }

    const res = await fetch('/api/admin/stats', {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) {
      setStatus('unauthorized');
      setRefreshing(false);
      return;
    }

    if (res.ok) {
      const data: AdminStats = await res.json();
      setStats(data);
      setStatus('ready');
    }
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadStats();
    const timer = setInterval(() => loadStats(false), 15000);
    return () => clearInterval(timer);
  }, [loadStats]);

  const buildShareText = () => {
    if (!stats) return '';
    return [
      `【Commoniche 本日の状況（${stats.date}）】`,
      `・訪問者数：${stats.todayVisits}人`,
      `・投票数：${stats.todayVotes}票`,
      `・新規登録：${stats.todaySignups}人`,
      '',
      'みんなの多数派はどっち？今すぐチェック👇',
      '#Commoniche #コモニッチ',
    ].join('\n');
  };

  const handleCopyShare = async () => {
    const text = buildShareText();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenX = () => {
    const text = buildShareText();
    if (!text) return;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (status === 'loading') {
    return (
      <main className="min-h-[100dvh] bg-slate-950 text-white flex items-center justify-center text-xs font-bold text-indigo-400">
        管理者権限を確認中...
      </main>
    );
  }

  if (status === 'unauthorized') {
    return (
      <main className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-400" />
        <h1 className="text-base font-black">管理者専用ページです</h1>
        <p className="text-xs text-slate-400 max-w-xs">
          許可された管理者アカウントでログインしてください。
        </p>
        <Link
          href="/auth"
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
        >
          ログインへ進む
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] bg-slate-950 text-white p-4 pb-24 font-sans">
      <div className="max-w-md mx-auto space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black tracking-widest text-indigo-400">ADMIN LIVE</p>
            <h1 className="text-lg font-black">本日の状況（{stats?.date}）</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadStats(true)}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800"
              title="今すぐ更新"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <Link
              href="/admin/seed"
              className="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>お題投稿</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 font-bold">本日の訪問者</p>
            <p className="text-3xl font-black text-cyan-400 mt-1">{stats?.todayVisits ?? 0}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 font-bold">本日の投票数</p>
            <p className="text-3xl font-black text-emerald-400 mt-1">{stats?.todayVotes ?? 0}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 font-bold">新規登録ユーザー</p>
            <p className="text-3xl font-black text-amber-300 mt-1">{stats?.todaySignups ?? 0}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 font-bold">本日のお題投稿</p>
            <p className="text-3xl font-black text-purple-400 mt-1">{stats?.todayQuestions ?? 0}</p>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-black text-white">X 周知テキスト</p>
          <pre className="text-[11px] text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-3 whitespace-pre-wrap font-sans">
            {buildShareText()}
          </pre>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopyShare}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : null}
              <span>{copied ? 'コピー済み' : '文面をコピー'}</span>
            </button>
            <button
              onClick={handleOpenX}
              className="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              <span>Xで投稿</span>
            </button>
          </div>
          {stats?.updatedAt && (
            <p className="text-[10px] text-slate-500 text-right">
              最終更新: {new Date(stats.updatedAt).toLocaleTimeString('ja-JP')}（15秒ごとに自動更新）
            </p>
          )}
        </div>
      </div>
    </main>
  );
}