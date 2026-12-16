'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ShieldCheck, 
  FileText, 
  HelpCircle, 
  LogOut, 
  Trash2, 
  ChevronRight, 
  X, 
  AlertTriangle,
  UserCheck,
  UserX,
  RotateCcw,
  Check
} from 'lucide-react';

const SKIPPED_Q_IDS_KEY = 'commoniche_skipped_question_ids';
const CURRENT_Q_ID_KEY = 'commoniche_current_question_id';
const CURRENT_Q_INDEX_KEY = 'majority_current_index';

export default function SettingsPage() {
  const router = useRouter();
  const mainRef = useRef<HTMLElement | null>(null);
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [resetDone, setResetDone] = useState(false);
  const [modalType, setModalType] = useState<'terms' | 'contact' | 'deleteAccount' | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const checkUserSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
      setIsCheckingAuth(false);
    };
    checkUserSession();
  }, []);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("[data-scrollable='true']")) {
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

  const handleResetSkippedHistory = () => {
    try {
      sessionStorage.removeItem(SKIPPED_Q_IDS_KEY);
      sessionStorage.removeItem(CURRENT_Q_ID_KEY);
      sessionStorage.removeItem(CURRENT_Q_INDEX_KEY);
      setResetDone(true);
      setTimeout(() => setResetDone(false), 2500);
    } catch (e) {
      console.error('スキップ履歴のリセットに失敗しました:', e);
    }
  };

  const handleLogout = async () => {
    if (!isLoggedIn) return;
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    router.push('/');
  };

  const handleDeleteAccount = async () => {
    if (!isLoggedIn) return;
    setIsDeleting(true);
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id;

    if (uid) {
      await supabase.from('questions').delete().eq('user_id', uid);
      await supabase.from('user_votes').delete().eq('user_id', uid);
      await supabase.from('comments').delete().eq('user_id', uid);
      await supabase.from('profiles').delete().eq('id', uid);
      
      await supabase.auth.signOut();
      localStorage.clear();
      sessionStorage.clear();
      setIsDeleting(false);
      setModalType(null);
      router.push('/');
    }
  };

  return (
    <main
      ref={mainRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center p-4 pb-24 font-sans select-none"
    >
      
      {/* ヘッダー */}
      <div className="w-full max-w-sm flex items-center justify-between z-20 px-2 pt-2 mb-6 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black tracking-widest bg-gradient-to-r from-rose-400 to-amber-400 bg-clip-text text-transparent">
            SETTINGS
          </span>
        </div>
        <div className="text-[10px] font-mono font-bold text-slate-500 bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
          v1.0.0
        </div>
      </div>

      <div className="w-full max-w-sm space-y-5 overflow-y-auto overscroll-contain flex-1 pb-4" data-scrollable="true">

        {/* 🔄 閲覧・フィード操作 */}
        <div className="space-y-2">
          <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-wider px-1">
            閲覧 ＆ フィード設定
          </h2>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/60 shadow-lg">
            <button
              onClick={handleResetSkippedHistory}
              className="w-full p-3.5 flex items-center justify-between hover:bg-slate-800/50 transition text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                  {resetDone ? <Check className="w-4 h-4 text-emerald-400" /> : <RotateCcw className="w-4 h-4" />}
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">
                    {resetDone ? 'スキップ履歴をリセットしました！' : 'スキップしたお題の履歴をリセット'}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    投票済みのお題はそのまま保持されます
                  </span>
                </div>
              </div>
              {resetDone ? (
                <span className="text-[10px] font-black text-emerald-400 shrink-0">完了</span>
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>
          </div>
        </div>
        
        {/* 📜 1. サポート＆利用規約 */}
        <div className="space-y-2">
          <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-wider px-1">
            サポート ＆ 法的情報
          </h2>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/60 shadow-lg">
            
            <button
              onClick={() => setModalType('terms')}
              className="w-full p-3.5 flex items-center justify-between hover:bg-slate-800/50 transition text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 text-slate-300 rounded-xl">
                  <FileText className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-white">利用規約</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>

            <Link
              href="/privacy"
              className="w-full p-3.5 flex items-center justify-between hover:bg-slate-800/50 transition text-left block"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 text-slate-300 rounded-xl">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-xs font-bold text-white">プライバシーポリシー</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </Link>

            <button
              onClick={() => setModalType('contact')}
              className="w-full p-3.5 flex items-center justify-between hover:bg-slate-800/50 transition text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 text-slate-300 rounded-xl">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-white">お問い合わせ・不具合報告</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>

          </div>
        </div>

        {/* ⚠️ 2. アカウント操作 */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
              アカウント操作
            </h2>
            {!isCheckingAuth && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                isLoggedIn ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-400'
              }`}>
                {isLoggedIn ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                {isLoggedIn ? 'ログイン中' : '未ログイン'}
              </span>
            )}
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/60 shadow-lg">
            
            <button
              onClick={handleLogout}
              disabled={!isLoggedIn || isCheckingAuth}
              className={`w-full p-3.5 flex items-center justify-between transition text-left text-slate-300 ${
                !isLoggedIn ? 'opacity-40 cursor-not-allowed bg-slate-950/40' : 'hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 text-slate-400 rounded-xl">
                  <LogOut className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold block">ログアウト</span>
                  {!isLoggedIn && <span className="text-[9px] text-slate-500">ログインしていません</span>}
                </div>
              </div>
            </button>

            <button
              onClick={() => isLoggedIn && setModalType('deleteAccount')}
              disabled={!isLoggedIn || isCheckingAuth}
              className={`w-full p-3.5 flex items-center justify-between transition text-left text-rose-400 ${
                !isLoggedIn ? 'opacity-40 cursor-not-allowed bg-slate-950/40' : 'hover:bg-rose-950/30'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold block">アカウントを完全に削除（退会）</span>
                  {!isLoggedIn && <span className="text-[9px] text-slate-500">ログインしていません</span>}
                </div>
              </div>
              {isLoggedIn && <ChevronRight className="w-4 h-4 text-rose-500/50" />}
            </button>

          </div>
        </div>

      </div>

      {/* モーダル表示 */}
      {modalType && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-2xl relative max-h-[80vh] flex flex-col">
            
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-black text-white">
                {modalType === 'terms' && '利用規約'}
                {modalType === 'contact' && 'お問い合わせ'}
                {modalType === 'deleteAccount' && 'アカウント削除の確認'}
              </h3>
              <button
                onClick={() => setModalType(null)}
                className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div data-scrollable="true" className="flex-1 overflow-y-auto overscroll-contain text-xs text-slate-300 leading-relaxed space-y-3 pr-1">
              {modalType === 'terms' && (
                <div className="space-y-2 text-[11px] text-slate-400">
                  <p>本サービス（MAJORITY）をご利用いただきありがとうございます。</p>
                  <p>・不適切なコンテンツ（誹謗中傷、公序良俗に反する表現）の投稿は禁止します。</p>
                  <p>・違反行為が確認された場合、アカウントやお題を事前予告なく削除する場合があります。</p>
                </div>
              )}

              {modalType === 'contact' && (
                <div className="space-y-3 text-[11px]">
                  <p className="text-slate-400">ご意見・ご要望や不具合の報告は、以下の公式サポート窓口までご連絡ください。</p>
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center font-mono text-indigo-400 select-all">
                    cn.commoniche@gmail.com
                  </div>
                </div>
              )}

              {modalType === 'deleteAccount' && (
                <div className="space-y-3 pt-1 text-center">
                  <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto text-rose-400">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <p className="text-slate-300 font-bold">本当に退会しますか？</p>
                  <p className="text-[11px] text-slate-400">
                    あなたがこれまでに投稿したお題、コメント、投票履歴がすべて削除されます。この操作は取り消せません。
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      onClick={() => setModalType(null)}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
                    >
                      キャンセル
                    </button>
                    <button
                      onClick={handleDeleteAccount}
                      disabled={isDeleting}
                      className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition disabled:opacity-50 shadow-lg shadow-rose-900/30"
                    >
                      {isDeleting ? '削除中...' : '退会する'}
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </main>
  );
}