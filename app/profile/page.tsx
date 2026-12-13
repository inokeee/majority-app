'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Sparkles, Heart, X, ChevronRight, Edit2, Trash2, AlertTriangle, Bookmark, Settings } from 'lucide-react';
import Link from 'next/link';

interface Question {
  id: string;
  title: string;
  agree_label: string;
  disagree_label: string;
  agree_count: number;
  disagree_count: number;
  category?: string;
  created_at: string;
}

interface Comment {
  id: string;
  content: string;
  likes_count: number;
  created_at: string;
}

export default function ProfilePage() {
  const mainRef = useRef<HTMLElement | null>(null);
  const [userName, setUserName] = useState('ゲストユーザー');
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState('');

  const [activeTab, setActiveTab] = useState<'myQuestions' | 'bookmarks'>('myQuestions');

  const [myQuestions, setMyQuestions] = useState<Question[]>([]);
  const [bookmarkQuestions, setBookmarkQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [questionComments, setQuestionComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  useEffect(() => {
    fetchAllProfileData();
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
  }, [loading]);

  const fetchAllProfileData = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setLoading(false);
      return;
    }

    const uid = session.user.id;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', uid)
      .single();

    if (profileData?.username) {
      setUserName(profileData.username);
      setTempName(profileData.username);
    }

    const { data: qData, error } = await supabase
      .from('questions')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false });

    if (!error && qData) {
      setMyQuestions(qData);
    }

    const { data: bmData } = await supabase
      .from('bookmarks')
      .select('question_id')
      .eq('user_id', uid);

    if (bmData && bmData.length > 0) {
      const bmIds = bmData.map((b) => b.question_id);
      const { data: bmQData } = await supabase
        .from('questions')
        .select('*')
        .in('id', bmIds);
      if (bmQData) setBookmarkQuestions(bmQData);
    } else {
      try {
        const localBm = localStorage.getItem('majority_local_bookmarks');
        if (localBm) {
          const parsedIds = JSON.parse(localBm);
          if (parsedIds.length > 0) {
            const { data: localQData } = await supabase
              .from('questions')
              .select('*')
              .in('id', parsedIds);
            if (localQData) setBookmarkQuestions(localQData);
          }
        }
      } catch (e) {}
    }

    setLoading(false);
  };

  const handleSaveName = async () => {
    if (!tempName.trim()) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const uid = session.user.id;
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: uid, username: tempName.trim() });

    if (!error) {
      setUserName(tempName.trim());
      setIsEditingName(false);
    }
  };

  const confirmDelete = async () => {
    if (deleteTargetId === null) return;

    try {
      await supabase.from('comments').delete().eq('question_id', deleteTargetId);
      await supabase.from('user_votes').delete().eq('question_id', deleteTargetId);
      await supabase.from('bookmarks').delete().eq('question_id', deleteTargetId);

      const { error } = await supabase
        .from('questions')
        .delete()
        .eq('id', deleteTargetId);

      if (error) {
        console.error('削除エラー:', error);
        alert(`削除に失敗しました: ${error.message}`);
      } else {
        setMyQuestions((prev) => prev.filter((q) => q.id !== deleteTargetId));
        setDeleteTargetId(null);
      }
    } catch (err) {
      console.error('予期せぬエラー:', err);
      alert('削除処理中にエラーが発生しました。');
    }
  };

  const handleOpenComments = async (q: Question) => {
    setSelectedQuestion(q);
    setLoadingComments(true);

    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('question_id', q.id)
      .order('likes_count', { ascending: false });

    if (!error && data) {
      setQuestionComments(data);
    } else {
      setQuestionComments([]);
    }
    setLoadingComments(false);
  };

  if (loading) {
    return (
      <main className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center justify-center font-sans">
        <Sparkles className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
        <p className="text-xs font-bold text-slate-400">マイページを読み込み中...</p>
      </main>
    );
  }

  return (
    <main
      ref={mainRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center p-4 pb-20 font-sans select-none"
    >
      
      {/* ヘッダー（固定） */}
      <div className="w-full max-w-sm flex items-center justify-between py-3 mb-4 border-b border-slate-800 px-1 shrink-0">
        <div className="w-8" />
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black tracking-widest bg-gradient-to-r from-rose-400 to-amber-400 bg-clip-text text-transparent">
            MY PAGE
          </span>
        </div>
        <Link
          href="/settings"
          className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition"
          title="設定"
        >
          <Settings className="w-4 h-4" />
        </Link>
      </div>

      {/* ユーザー名＆編集エリア（固定） */}
      <div className="w-full max-w-sm bg-slate-900/80 border border-slate-800 rounded-2xl p-4 mb-4 flex items-center justify-between shadow-lg shrink-0">
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ユーザー名</span>
          {isEditingName ? (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                maxLength={20}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={handleSaveName}
                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition"
              >
                保存
              </button>
            </div>
          ) : (
            <h2 className="text-sm font-black text-white">{userName}</h2>
          )}
        </div>

        {!isEditingName && (
          <button
            onClick={() => setIsEditingName(true)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition flex items-center gap-1 text-xs font-bold"
          >
            <Edit2 className="w-3.5 h-3.5" /> 編集
          </button>
        )}
      </div>

      {/* タブ切り替え（固定） */}
      <div className="w-full max-w-sm flex bg-slate-900 p-1 rounded-2xl border border-slate-800 mb-4 shrink-0">
        <button
          onClick={() => setActiveTab('myQuestions')}
          className={`flex-1 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition ${
            activeTab === 'myQuestions' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>投稿 ({myQuestions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('bookmarks')}
          className={`flex-1 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition ${
            activeTab === 'bookmarks' ? 'bg-amber-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>保存 ({bookmarkQuestions.length})</span>
        </button>
      </div>

      {/* コンテンツエリア：ここだけ内部スクロール可能 */}
      <div
        data-scrollable="true"
        className="w-full max-w-sm flex-1 overflow-y-auto overscroll-contain space-y-3 pb-4"
      >
        {activeTab === 'myQuestions' && (
          <>
            <h3 className="text-xs font-black text-slate-400 px-1 uppercase tracking-wider">
              自分が投稿したお題一覧
            </h3>

            {myQuestions.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 text-center space-y-2">
                <p className="text-xs text-slate-400 font-bold">まだお題を投稿していません</p>
                <p className="text-[10px] text-slate-500">下のメニューからお題を作ってみよう！</p>
              </div>
            ) : (
              myQuestions.map((q) => {
                const total = (q.agree_count || 0) + (q.disagree_count || 0);
                const agreePercent = total > 0 ? Math.round(((q.agree_count || 0) / total) * 100) : 50;
                const disagreePercent = 100 - agreePercent;

                return (
                  <div
                    key={q.id}
                    onClick={() => handleOpenComments(q)}
                    className="bg-slate-900/90 hover:bg-slate-900 border border-slate-800 rounded-2xl p-4 cursor-pointer transition space-y-3 shadow-lg group relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-500 font-mono">
                        {new Date(q.created_at).toLocaleDateString()}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTargetId(q.id);
                        }}
                        className="p-1.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/30 text-rose-400 rounded-lg transition"
                        title="このお題を削除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h4 className="text-xs font-black text-white line-clamp-2 group-hover:text-indigo-300 transition pr-6">
                      {q.title}
                    </h4>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold">
                        <span className="text-emerald-400">⭕ {q.agree_label} ({agreePercent}%)</span>
                        <span className="text-rose-400">❌ {q.disagree_label} ({disagreePercent}%)</span>
                      </div>
                      <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
                        <div style={{ width: `${agreePercent}%` }} className="bg-emerald-500 h-full" />
                        <div style={{ width: `${disagreePercent}%` }} className="bg-rose-500 h-full" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                      <span>総投票数: {total}票</span>
                      <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition">
                        コメントを見る <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {activeTab === 'bookmarks' && (
          <>
            <h3 className="text-xs font-black text-slate-400 px-1 uppercase tracking-wider">
              保存したお題
            </h3>
            {bookmarkQuestions.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 text-center space-y-2">
                <p className="text-xs text-slate-400 font-bold">保存したお題はありません</p>
                <p className="text-[10px] text-slate-500">お題カードのブックマークボタンを押して保存できます</p>
              </div>
            ) : (
              bookmarkQuestions.map((q) => {
                const total = (q.agree_count || 0) + (q.disagree_count || 0);
                const agreeP = total > 0 ? Math.round(((q.agree_count || 0) / total) * 100) : 50;
                return (
                  <Link
                    key={q.id}
                    href={`/?focus=${q.id}`}
                    className="block bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 transition shadow-md space-y-2 group"
                  >
                    <div className="flex items-center justify-end text-[10px]">
                      <span className="text-slate-500">総投票数: {total}票</span>
                    </div>
                    <h3 className="text-xs font-black text-white group-hover:text-amber-300 transition line-clamp-2">
                      {q.title}
                    </h3>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                      <span>賛成 {agreeP}% vs 反対 {100 - agreeP}%</span>
                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-white transition" />
                    </div>
                  </Link>
                );
              })
            )}
          </>
        )}
      </div>

      {/* アプリ内カスタム削除確認モーダル */}
      {deleteTargetId !== null && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-slate-900 border border-slate-800 rounded-3xl p-5 text-center space-y-4 shadow-2xl">
            <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            
            <div className="space-y-1">
              <h3 className="text-xs font-black text-white">お題の削除</h3>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                本当にこのお題を削除しますか？<br />一度消したデータは復元できません。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setDeleteTargetId(null)}
                className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
              >
                キャンセル
              </button>
              <button
                onClick={confirmDelete}
                className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-rose-900/30"
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* コメント一覧モーダル */}
      {selectedQuestion && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 flex items-end justify-center">
          <div className="w-full max-w-md h-[80vh] bg-slate-900 border-t border-slate-800 rounded-t-3xl z-50 flex flex-col overflow-hidden shadow-2xl">
            
            <div className="p-4 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-indigo-400">お題に対するコメント一覧（いいね順）</span>
                <button
                  onClick={() => setSelectedQuestion(null)}
                  className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <h3 className="text-xs font-black text-white line-clamp-2">
                {selectedQuestion.title}
              </h3>
            </div>

            <div
              data-scrollable="true"
              className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3"
            >
              {loadingComments ? (
                <div className="text-center py-10 text-xs text-slate-500">コメントを読み込み中...</div>
              ) : questionComments.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500">まだコメントが投稿されていません</div>
              ) : (
                questionComments.map((comment, index) => (
                  <div key={comment.id} className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span># {index + 1} 位</span>
                      <span>{new Date(comment.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{comment.content}</p>
                    <div className="flex justify-end">
                      <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-900 rounded-full border border-slate-800 text-rose-400 text-[11px] font-bold">
                        <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                        <span>{comment.likes_count || 0}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>
      )}

    </main>
  );
}