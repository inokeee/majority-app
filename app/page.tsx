'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { 
  Heart, 
  MessageCircle, 
  X, 
  ChevronDown, 
  Sparkles, 
  Send, 
  Share2, 
  Check,
  Bookmark,
  Flame
} from 'lucide-react';

interface Question {
  id: string;
  title: string;
  agree_label: string;
  disagree_label: string;
  agree_count: number;
  disagree_count: number;
  category?: string;
  user_id?: string | null;
  created_at?: string;
  score?: number;
  isHot?: boolean;
  option_a_scores?: { axis1: number; axis2: number; axis3: number };
  option_b_scores?: { axis1: number; axis2: number; axis3: number };
}

interface Comment {
  id: string;
  question_id: string;
  user_id: string | null;
  content: string;
  choice: 'agree' | 'disagree';
  created_at: string;
  likes_count: number;
}

const LOCAL_VOTES_KEY = 'commoniche_local_votes';
const CURRENT_Q_ID_KEY = 'commoniche_current_question_id';
const LIKED_COMMENTS_KEY = 'commoniche_liked_comments';
const SKIPPED_Q_IDS_KEY = 'commoniche_skipped_question_ids';
const PENDING_QUESTIONS_KEY = 'commoniche_pending_question_ids';

const cardVariants = {
  enter: (dir: 'next' | 'prev' | null) => ({
    y: dir === 'prev' ? -100 : dir === 'next' ? 100 : 0,
    opacity: dir ? 0 : 1,
    scale: dir ? 0.96 : 1,
  }),
  center: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { duration: 0.2, ease: 'easeOut' as const },
  },
  exit: (dir: 'next' | 'prev' | null) => ({
    y: dir === 'prev' ? 220 : -220,
    opacity: 0,
    scale: 0.96,
    transition: { duration: 0.18, ease: 'easeIn' as const },
  }),
};

function MainFeed() {
  const searchParams = useSearchParams();
  const focusId = searchParams.get('focus');

  const mainRef = useRef<HTMLElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchCurrentYRef = useRef<number | null>(null);
  const ignoreSwipeRef = useRef<boolean>(false);
  const lastSwipeTimeRef = useRef<number>(0);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [minIndex, setMinIndex] = useState(0);
  const [wallBumpTick, setWallBumpTick] = useState(0);
  const [finishedAll, setFinishedAll] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const [userId, setUserId] = useState<string | null>(null);
  const [userVotes, setUserVotes] = useState<{ [key: string]: 'agree' | 'disagree' }>({});
  const [bookmarkedIds, setBookmarkedIds] = useState<{ [key: string]: boolean }>({});
  
  const [swipeDir, setSwipeDir] = useState<'next' | 'prev' | null>(null);
  const swipeDirRef = useRef<'next' | 'prev' | null>(null);
  const isFetchingRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const [cardTransitionDir, setCardTransitionDir] = useState<'agree' | 'disagree' | 'none'>('none');

  const [comments, setComments] = useState<Comment[]>([]);
  const [likedCommentIds, setLikedCommentIds] = useState<{ [key: string]: boolean }>({});
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLikedCommentIds(readLikedComments());
    hasInitializedRef.current = false;
    initFetch(false);
  }, [focusId]);

  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && hasInitializedRef.current) {
        initFetch(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [focusId]);

  useEffect(() => {
    if (!loading && questions.length > 0 && questions[currentIndex]) {
      sessionStorage.setItem('majority_current_index', currentIndex.toString());
      sessionStorage.setItem(CURRENT_Q_ID_KEY, questions[currentIndex].id);
    }
  }, [currentIndex, loading, questions]);

  useEffect(() => {
    if (questions[currentIndex]) {
      fetchComments(questions[currentIndex].id);
      setCardTransitionDir('none');
      setWallBumpTick(0);
    }
  }, [currentIndex, questions, userId]);

  const readLocalVotes = (): { [key: string]: 'agree' | 'disagree' } => {
    try {
      const raw = sessionStorage.getItem(LOCAL_VOTES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };

  const writeLocalVotes = (nextVotes: { [key: string]: 'agree' | 'disagree' }) => {
    try {
      sessionStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(nextVotes));
    } catch {}
  };

  const readSkippedIds = (): string[] => {
    try {
      const raw = sessionStorage.getItem(SKIPPED_Q_IDS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const addSkippedId = (qId: string) => {
    try {
      const current = new Set(readSkippedIds());
      current.add(qId);
      sessionStorage.setItem(SKIPPED_Q_IDS_KEY, JSON.stringify(Array.from(current)));
    } catch {}
  };

  const readLikedComments = (): { [key: string]: boolean } => {
    try {
      const raw = sessionStorage.getItem(LIKED_COMMENTS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };

  const writeLikedComments = (nextLiked: { [key: string]: boolean }) => {
    try {
      sessionStorage.setItem(LIKED_COMMENTS_KEY, JSON.stringify(nextLiked));
    } catch {}
  };

  const trackedKey = `commoniche_tracked_${new Date().toISOString().slice(0, 10)}`;
  if (!sessionStorage.getItem(trackedKey)) {
    sessionStorage.setItem(trackedKey, '1');
    // 上記の visitorId 生成 & fetch('/api/track-visit', ...) を実行
  }

  const claimPendingQuestionsIfLoggedIn = async (accessToken: string | undefined, loggedInUid: string) => {
    try {
      const raw = localStorage.getItem(PENDING_QUESTIONS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const questionIds: string[] = Array.isArray(parsed) ? parsed : [];
      if (questionIds.length === 0) return;

      if (accessToken) {
        const res = await fetch('/api/questions/claim', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ questionIds }),
        });
        if (res.ok) {
          localStorage.removeItem(PENDING_QUESTIONS_KEY);
          setQuestions((prev) =>
            prev.map((q) =>
              questionIds.includes(q.id) && !q.user_id
                ? { ...q, user_id: loggedInUid }
                : q
            )
          );
        }
      }
    } catch (err) {
      console.error('未ログイン投稿の自動紐づけエラー:', err);
    }
  };

  const resolveInitialIndex = (list: Question[]) => {
    if (focusId) {
      const idx = list.findIndex((q) => q.id === focusId);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  };

  const initFetch = async (silent = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      if (!silent && !hasInitializedRef.current) {
        setLoading(true);
      }

      const { data: { session } } = await supabase.auth.getSession();
      const currentUid = session?.user?.id || null;
      setUserId(currentUid);
      try {
          const VISITOR_KEY = 'commoniche_visitor_id';
          let visitorId = localStorage.getItem(VISITOR_KEY);
          if (!visitorId) {
            visitorId = crypto.randomUUID();
            localStorage.setItem(VISITOR_KEY, visitorId);
          }
          fetch('/api/track-visit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ visitorId, userId: currentUid, path: '/' }),
          }).catch(() => {});
        } catch {}

      if (currentUid) {
        await claimPendingQuestionsIfLoggedIn(session?.access_token, currentUid);
      }

      let votesMap: { [key: string]: 'agree' | 'disagree' } = readLocalVotes();
      let bookmarksMap: { [key: string]: boolean } = {};

      if (currentUid) {
        const { data: votesData } = await supabase
          .from('user_votes')
          .select('question_id, selected_option')
          .eq('user_id', currentUid);

        if (votesData) {
          const dbVotes: { [key: string]: 'agree' | 'disagree' } = {};
          votesData.forEach((v) => {
            dbVotes[v.question_id] = v.selected_option === 'A' ? 'agree' : 'disagree';
          });
          votesMap = { ...votesMap, ...dbVotes };
          writeLocalVotes(votesMap);
        }
        setUserVotes(votesMap);

        const { data: bmData } = await supabase
          .from('bookmarks')
          .select('question_id')
          .eq('user_id', currentUid);

        if (bmData) {
          bmData.forEach((b) => {
            bookmarksMap[b.question_id] = true;
          });
          setBookmarkedIds(bookmarksMap);
        }
      } else {
        setUserVotes(votesMap);
        try {
          const localBm = localStorage.getItem('majority_local_bookmarks');
          if (localBm) {
            const parsed = JSON.parse(localBm);
            parsed.forEach((id: string) => { bookmarksMap[id] = true; });
            setBookmarkedIds(bookmarksMap);
          }
        } catch (e) {}
      }

      if (!hasInitializedRef.current) {
        swipeDirRef.current = null;
        setSwipeDir(null);

        const excludedSet = new Set<string>([
          ...readSkippedIds(),
          ...Object.keys(votesMap),
        ]);
        const feedParams = new URLSearchParams();
        if (currentUid) feedParams.set('userId', currentUid);
        if (focusId) feedParams.set('focusId', focusId);
        if (excludedSet.size > 0) feedParams.set('excludeIds', Array.from(excludedSet).join(','));

        const feedRes = await fetch(`/api/questions/feed?${feedParams.toString()}`);
        const feedJson = await feedRes.json();
        const scored: Question[] = feedJson.questions || [];

        if (scored.length > 0) {
          const startIdx = resolveInitialIndex(scored);
          setQuestions(scored);
          setFinishedAll(false);
          setMinIndex(startIdx);
          setCurrentIndex(startIdx);
        } else {
          setQuestions([]);
          setFinishedAll(true);
        }

        hasInitializedRef.current = true;
      }
    } finally {
      isFetchingRef.current = false;
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const fetchComments = async (qId: string) => {
    const { data } = await supabase
      .from('comments')
      .select('*')
      .eq('question_id', qId)
      .order('likes_count', { ascending: false })
      .order('created_at', { ascending: false });

    if (data && data.length > 0) {
      setComments(data);
    } else {
      setComments([]);
    }
  };

  const handleVote = async (type: 'agree' | 'disagree') => {
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    if (userVotes[currentQ.id]) return;

    setCardTransitionDir(type);

    const updatedUserVotes = { ...userVotes, [currentQ.id]: type };
    setUserVotes(updatedUserVotes);
    writeLocalVotes(updatedUserVotes);

    const updateColumn = type === 'agree' ? 'agree_count' : 'disagree_count';
    const currentCount = Number(currentQ[updateColumn] || 0);
    const newCount = currentCount + 1;

    await supabase
      .from('questions')
      .update({ [updateColumn]: newCount })
      .eq('id', currentQ.id);

    if (userId) {
      const dbOption = type === 'agree' ? 'A' : 'B';
      await supabase.from('user_votes').upsert(
        [{ user_id: userId, question_id: currentQ.id, selected_option: dbOption }],
        { onConflict: 'user_id,question_id' }
      );

      const selectedScores = type === 'agree' 
        ? (currentQ.option_a_scores || { axis1: 0, axis2: 0, axis3: 0 })
        : (currentQ.option_b_scores || { axis1: 0, axis2: 0, axis3: 0 });

      const { data: profileData } = await supabase
        .from('profiles')
        .select('total_axis_scores')
        .eq('id', userId)
        .single();

      const currentTotal = profileData?.total_axis_scores || { axis1: 0, axis2: 0, axis3: 0 };

      const newTotalScores = {
        axis1: (currentTotal.axis1 || 0) + (selectedScores.axis1 || 0),
        axis2: (currentTotal.axis2 || 0) + (selectedScores.axis2 || 0),
        axis3: (currentTotal.axis3 || 0) + (selectedScores.axis3 || 0),
      };

      await supabase
        .from('profiles')
        .upsert({ id: userId, total_axis_scores: newTotalScores });
    }

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === currentQ.id
          ? { ...q, [updateColumn]: newCount }
          : q
      )
    );
  };

  const toggleBookmark = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    const isCurrentlyBm = !!bookmarkedIds[currentQ.id];
    const updatedBm = { ...bookmarkedIds, [currentQ.id]: !isCurrentlyBm };
    if (!updatedBm[currentQ.id]) delete updatedBm[currentQ.id];
    setBookmarkedIds(updatedBm);

    if (userId) {
      if (isCurrentlyBm) {
        await supabase.from('bookmarks').delete().match({ user_id: userId, question_id: currentQ.id });
      } else {
        await supabase.from('bookmarks').upsert([{ user_id: userId, question_id: currentQ.id }]);
      }
    } else {
      try {
        const currentList = Object.keys(updatedBm);
        localStorage.setItem('majority_local_bookmarks', JSON.stringify(currentList));
      } catch (e) {}
    }
  };

  const canTriggerSwipe = () => {
    const now = Date.now();
    if (now - lastSwipeTimeRef.current < 250) {
      return false;
    }
    lastSwipeTimeRef.current = now;
    return true;
  };

  const nextQuestion = () => {
    if (!canTriggerSwipe()) return;
    if (finishedAll) return;

    setIsSheetOpen(false);
    const currentQ = questions[currentIndex];
    if (currentQ && !userVotes[currentQ.id]) {
      addSkippedId(currentQ.id);
    }

    if (currentIndex < questions.length - 1) {
      swipeDirRef.current = 'next';
      setSwipeDir('next');
      setCurrentIndex((prev) => prev + 1);
    } else {
      swipeDirRef.current = 'next';
      setSwipeDir('next');
      setFinishedAll(true);
    }
  };

  const prevQuestion = () => {
    if (!canTriggerSwipe()) return;

    setIsSheetOpen(false);
    if (finishedAll) {
      setFinishedAll(false);
      return;
    }
    if (currentIndex > minIndex) {
      swipeDirRef.current = 'prev';
      setSwipeDir('prev');
      setCurrentIndex((prev) => prev - 1);
    } else {
      swipeDirRef.current = null;
      setSwipeDir(null);
      setWallBumpTick((prev) => prev + 1);
    }
  };

  const handleDragEnd = (_: any, info: any) => {
    const offsetY = info.offset.y;
    if (offsetY < -45) {
      nextQuestion();
    } else if (offsetY > 45) {
      prevQuestion();
    }
  };

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    const isInteractiveOrScrollable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.closest("[data-scrollable='true']")) return true;
      if (target.closest('button, a, input, textarea, select, [role="button"]')) return true;
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isSheetOpen || e.touches.length !== 1) {
        ignoreSwipeRef.current = true;
        touchStartYRef.current = null;
        touchCurrentYRef.current = null;
        return;
      }
      ignoreSwipeRef.current = isInteractiveOrScrollable(e.target);
      touchStartYRef.current = e.touches[0].clientY;
      touchCurrentYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isSheetOpen) return;
      if (!isInteractiveOrScrollable(e.target) && e.cancelable) {
        e.preventDefault();
      }
      if (!ignoreSwipeRef.current && e.touches.length === 1) {
        touchCurrentYRef.current = e.touches[0].clientY;
      }
    };

    const onTouchEnd = () => {
      if (
        !ignoreSwipeRef.current &&
        touchStartYRef.current !== null &&
        touchCurrentYRef.current !== null
      ) {
        const deltaY = touchCurrentYRef.current - touchStartYRef.current;
        if (deltaY < -45) {
          nextQuestion();
        } else if (deltaY > 45) {
          prevQuestion();
        }
      }
      touchStartYRef.current = null;
      touchCurrentYRef.current = null;
      ignoreSwipeRef.current = false;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, [isSheetOpen, currentIndex, minIndex, finishedAll, questions]);

  const handleOpenCommentsModal = () => {
    setIsSheetOpen(true);
  };

  const handlePostComment = async () => {
    if (!newComment.trim()) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;
    const currentVoteType = userVotes[currentQ.id] || 'agree';

    setIsPostingComment(true);
    const { data, error } = await supabase
      .from('comments')
      .insert([
        {
          question_id: currentQ.id,
          user_id: userId,
          content: newComment.trim(),
          choice: currentVoteType,
          likes_count: 0
        }
      ])
      .select()
      .single();

    if (!error && data) {
      setComments((prev) => [...prev, data].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0)));
      setNewComment('');
    }
    setIsPostingComment(false);
  };

  const handleLikeComment = async (commentId: string, currentLikes: number) => {
    const alreadyLiked = !!likedCommentIds[commentId];
    const delta = alreadyLiked ? -1 : 1;
    const nextLikes = Math.max(0, (currentLikes || 0) + delta);

    const updatedLiked = { ...likedCommentIds };
    if (alreadyLiked) {
      delete updatedLiked[commentId];
    } else {
      updatedLiked[commentId] = true;
    }
    setLikedCommentIds(updatedLiked);
    writeLikedComments(updatedLiked);

    setComments((prev) =>
      prev
        .map((c) => (c.id === commentId ? { ...c, likes_count: nextLikes } : c))
        .sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0))
    );

    await supabase
      .from('comments')
      .update({ likes_count: nextLikes })
      .eq('id', commentId);
  };

  const handleShareLink = () => {
    if (!currentQ) return;
    const shareUrl = `${window.location.origin}/?focus=${currentQ.id}`;
    const text = [
      '多数派はどっちか、コモニッチで確認しよう！',
      '',
      `「${currentQ.title}」`,
      `⭕ ${currentQ.agree_label} vs ❌ ${currentQ.disagree_label}`,
      '',
      '#Commoniche #コモニッチ',
      shareUrl,
    ].join('\n');

    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <main className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center justify-center font-sans">
        <Sparkles className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
        <p className="text-xs font-bold text-slate-400">お題を準備中...</p>
      </main>
    );
  }

  const currentQ = !finishedAll ? questions[currentIndex] : undefined;
  const hasVoted = currentQ ? !!userVotes[currentQ.id] : false;
  const votedType = currentQ ? userVotes[currentQ.id] : null;
  const isBookmarked = currentQ ? !!bookmarkedIds[currentQ.id] : false;

  const totalVotes = currentQ ? (currentQ.agree_count || 0) + (currentQ.disagree_count || 0) : 0;
  const agreePercent = totalVotes > 0 ? Math.round(((currentQ?.agree_count || 0) / totalVotes) * 100) : 50;
  const disagreePercent = 100 - agreePercent;

  const votedBgClass = votedType === 'agree' 
    ? 'bg-gradient-to-b from-emerald-950/50 via-slate-900/95 to-slate-950 border-emerald-500/40' 
    : 'bg-gradient-to-b from-rose-950/50 via-slate-900/95 to-slate-950 border-rose-500/40';

  const renderCommentPreview = (targetChoice: 'agree' | 'disagree', isTopPosition: boolean) => {
    const isAgree = targetChoice === 'agree';
    const borderColor = isAgree ? 'border-emerald-400' : 'border-rose-400';
    const textColor = isAgree ? 'text-emerald-200' : 'text-rose-200';
    const emptyColor = isAgree ? 'text-emerald-400/50' : 'text-rose-400/50';
    const bgTint = isAgree ? 'bg-emerald-950/25' : 'bg-rose-950/25';

    const matchedComments = comments.filter((c) => c.choice === targetChoice);
    const targetComment = matchedComments[0];

    return (
      <div
        className={`rounded-xl px-2.5 py-1.5 border-l-4 ${borderColor} ${bgTint} ${
          !isTopPosition ? 'mt-1.5' : ''
        }`}
      >
        <p
          className={`text-[11px] leading-snug line-clamp-2 ${
            targetComment?.content ? textColor : emptyColor
          }`}
        >
          {targetComment?.content || 'まだコメントがありません'}
        </p>
      </div>
    );
  };

  const topChoice = votedType || 'agree';
  const bottomChoice = topChoice === 'agree' ? 'disagree' : 'agree';

  return (
    <main
      ref={mainRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center justify-between p-4 font-sans select-none pb-16 pt-4"
    >
      
      {/* ヘッダー */}
      <div className="w-full max-w-sm flex items-center justify-between z-20 px-2 shrink-0">
        <div className="flex items-center gap-2.5 select-none">
          <img
            src="/images/Commoniche_logo.png"
            alt="Commoniche logo"
            className="h-9 w-9 object-contain shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-white">
            Commoniche
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {currentQ && (
            <button
              onClick={handleShareLink}
              className="flex items-center gap-1 text-[11px] font-bold text-indigo-300 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/30 px-2.5 py-1 rounded-full transition shadow-md active:scale-95"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? 'コピー完了!' : 'X用リンク'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 📱 メインコンテンツエリア（お題の文字数に応じて自然に伸縮し、最大520pxまで） */}
      <div className="w-[330px] max-w-full flex items-center justify-center relative my-auto shrink-0">
        {finishedAll || !currentQ ? (
          <div className="w-full min-h-[340px] max-h-[520px] rounded-3xl p-6 bg-slate-900/90 border border-slate-800 shadow-2xl flex flex-col items-center justify-center text-center space-y-3">
            <Sparkles className="w-9 h-9 text-indigo-400" />
            <p className="text-sm font-black leading-relaxed text-white">
              お題をすべて読み切りました！次のお題が投票されるのを待ちましょう！
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait" custom={swipeDirRef.current || swipeDir}>
            <motion.div
              key={currentQ.id}
              custom={swipeDirRef.current || swipeDir}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.2}
              onDragEnd={handleDragEnd}
              className={`w-full min-h-[330px] max-h-[520px] rounded-3xl shadow-2xl relative overflow-hidden touch-none transition-colors duration-500 ${
                !hasVoted 
                  ? 'bg-gradient-to-r from-emerald-950/60 via-slate-900/95 to-rose-950/60 border border-slate-800' 
                  : votedBgClass + ' border'
              }`}
            >
              <motion.div
                key={wallBumpTick > 0 ? `bump-${wallBumpTick}` : 'idle'}
                initial={wallBumpTick > 0 ? { y: 0, scale: 1 } : false}
                animate={
                  wallBumpTick > 0
                    ? {
                        y: [0, 28, 0],
                        scale: [1, 0.975, 1],
                        transition: {
                          duration: 0.24,
                          times: [0, 0.45, 1],
                          ease: ['easeOut', 'easeIn'],
                        },
                      }
                    : { y: 0, scale: 1 }
                }
                className={`w-full flex flex-col justify-between ${
                  !hasVoted ? 'p-5 gap-4' : 'p-4 gap-2.5'
                }`}
              >
                {/* 上部：左にHotバッジ、右に投稿バッジ ＆ ブックマークボタン */}
                <div className="flex items-center justify-between relative z-10 min-h-[26px]">
                  <div>
                    {currentQ.isHot && (
                      <span className="text-[10px] font-black text-orange-300 bg-orange-500/20 border border-orange-500/40 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                        <Flame className="w-3 h-3 fill-orange-400 text-orange-400" />
                        <span>HOT</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={toggleBookmark}
                      className={`p-1.5 rounded-full border transition ${
                        isBookmarked 
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' 
                          : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                      title={isBookmarked ? 'ブックマーク済' : 'ブックマークする'}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400' : ''}`} />
                    </button>

                    {currentQ.user_id && (
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> 
                        {currentQ.user_id === userId ? 'あなたの投稿' : 'ユーザー投稿'}
                      </span>
                    )}
                  </div>
                </div>

                {/* お題タイトル（文字数に応じて自然に縦に伸びる） */}
                <div
                  className={`text-center relative z-10 px-1 ${
                    !hasVoted ? 'py-5' : 'pt-1 pb-1'
                  }`}
                >
                  <h2
                    className={`font-black tracking-wide text-white ${
                      !hasVoted
                        ? 'text-base leading-relaxed'
                        : 'text-[13px] leading-snug line-clamp-3'
                    }`}
                  >
                    {currentQ.title}
                  </h2>
                </div>

                {/* 未投票画面 */}
                {!hasVoted ? (
                  <div className="relative z-10 space-y-3 pt-1">
                    <div className="flex items-center justify-center gap-4">
                      <button
                        onClick={() => handleVote('agree')}
                        className="w-32 h-24 bg-emerald-950/90 hover:bg-emerald-900 border-2 border-emerald-500/80 text-emerald-300 rounded-2xl flex flex-col items-center justify-center gap-1 font-black text-xs transition active:scale-95 shadow-xl p-2 text-center"
                      >
                        <span className="text-base">⭕</span>
                        <span className="line-clamp-2 leading-tight">{currentQ.agree_label}</span>
                      </button>

                      <button
                        onClick={() => handleVote('disagree')}
                        className="w-32 h-24 bg-rose-950/90 hover:bg-rose-900 border-2 border-rose-500/80 text-rose-300 rounded-2xl flex flex-col items-center justify-center gap-1 font-black text-xs transition active:scale-95 shadow-xl p-2 text-center"
                      >
                        <span className="text-base">❌</span>
                        <span className="line-clamp-2 leading-tight">{currentQ.disagree_label}</span>
                      </button>
                    </div>

                    <div className="text-center text-[10px] font-bold text-slate-400 flex items-center justify-center gap-1 pt-1">
                      <ChevronDown className="w-3 h-3 animate-bounce" />
                      <span>ボタンをタップして回答 / 上下にスワイプでお題移動</span>
                    </div>
                  </div>
                ) : (
                  /* 投票後画面 */
                  <motion.div 
                    initial={{ 
                      x: cardTransitionDir === 'agree' ? -80 : cardTransitionDir === 'disagree' ? 80 : 0, 
                      opacity: 0 
                    }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="relative z-10 space-y-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-around items-center text-[11px] font-black text-center gap-2">
                        <div className={`flex-1 ${votedType === 'agree' ? 'text-emerald-400 font-extrabold' : 'text-slate-300'}`}>
                          <div className="line-clamp-1">⭕ {currentQ.agree_label}</div>
                          <div className="text-sm">{agreePercent}%</div>
                        </div>
                        <div className={`flex-1 ${votedType === 'disagree' ? 'text-rose-400 font-extrabold' : 'text-slate-300'}`}>
                          <div className="line-clamp-1">❌ {currentQ.disagree_label}</div>
                          <div className="text-sm">{disagreePercent}%</div>
                        </div>
                      </div>

                      <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800 relative">
                        <div style={{ width: `${agreePercent}%` }} className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-700" />
                        <div style={{ width: `${disagreePercent}%` }} className="bg-gradient-to-r from-rose-500 to-pink-500 h-full transition-all duration-700" />
                      </div>

                      <div className="flex justify-between text-[10px] font-bold px-1 text-slate-400">
                        <span className={votedType === 'agree' ? 'text-emerald-400 font-black' : 'opacity-0'}>
                          ↑ あなたはこちら
                        </span>
                        <span className={votedType === 'disagree' ? 'text-rose-400 font-black' : 'opacity-0'}>
                          ↑ あなたはこちら
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-950/40 p-2 rounded-2xl border border-slate-800/60">
                      {renderCommentPreview(topChoice, true)}
                      {renderCommentPreview(bottomChoice, false)}
                    </div>

                    <button
                      onClick={handleOpenCommentsModal}
                      className="w-full py-2 bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-indigo-400" />
                      <span>すべてのコメントを見る ({comments.length}件)</span>
                    </button>

                    <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-2xl p-1.5 px-3">
                      <input
                        type="text"
                        placeholder="あなたの意見をコメントしよう！"
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handlePostComment()}
                        maxLength={150}
                        className="flex-1 bg-transparent text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none"
                      />
                      <button
                        onClick={handlePostComment}
                        disabled={!newComment.trim() || isPostingComment}
                        className="p-1.5 text-indigo-400 hover:text-indigo-300 disabled:opacity-40 transition"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-center text-[10px] font-bold text-slate-500 pt-0.5 flex items-center justify-center gap-1">
                      <ChevronDown className="w-3 h-3 animate-bounce" />
                      <span>下にスワイプして次のお題へ</span>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* コメントモーダル */}
      <AnimatePresence>
        {isSheetOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSheetOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40"
            />

            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto h-[80vh] bg-slate-900 border-t border-slate-800 rounded-t-3xl z-50 flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 backdrop-blur-md sticky top-0 z-10">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">みんなの本音コメント</h3>
                  <span className="text-xs text-slate-400">({comments.length})</span>
                </div>
                <button
                  onClick={() => setIsSheetOpen(false)}
                  className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div
                data-scrollable="true"
                className="flex-1 overflow-y-auto p-4 space-y-3"
              >
                {comments.map((comment) => {
                  const isAgree = comment.choice === 'agree';
                  const isLiked = !!likedCommentIds[comment.id];
                  return (
                    <div
                      key={comment.id}
                      className={`rounded-2xl p-3.5 space-y-2 border shadow-lg transition-all ${
                        isAgree
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-rose-950/20 border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`font-black ${isAgree ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isAgree ? `⭕ ${currentQ?.agree_label || '賛成の意見'}` : `❌ ${currentQ?.disagree_label || '反対の意見'}`}
                        </span>
                        <span className="text-slate-500 font-mono">
                          {new Date(comment.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      
                      <p className="text-xs text-slate-200 leading-relaxed font-medium">{comment.content}</p>
                      
                      <div className="flex justify-end pt-1">
                        <button
                          onClick={() => handleLikeComment(comment.id, comment.likes_count)}
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-full border font-bold text-[11px] shadow-sm active:scale-95 transition ${
                            isLiked
                              ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                              : 'bg-slate-950/80 hover:bg-slate-900 border-slate-800 text-rose-400'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-rose-400'}`} />
                          <span>{comment.likes_count || 0}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
                <input
                  type="text"
                  placeholder="あなたの本音を書く..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePostComment()}
                  maxLength={150}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={handlePostComment}
                  disabled={!newComment.trim() || isPostingComment}
                  className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center disabled:opacity-40 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <main className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center justify-center font-sans">
        <Sparkles className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
        <p className="text-xs font-bold text-slate-400">お題を準備中...</p>
      </main>
    }>
      <MainFeed />
    </Suspense>
  );
}