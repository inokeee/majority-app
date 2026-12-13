'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'

const PENDING_QUESTIONS_KEY = 'commoniche_pending_question_ids'

async function claimPendingQuestions() {
  try {
    const raw = localStorage.getItem(PENDING_QUESTIONS_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    const questionIds: string[] = Array.isArray(parsed) ? parsed : []
    if (questionIds.length === 0) return

    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) return

    const res = await fetch('/api/questions/claim', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ questionIds }),
    })

    if (res.ok) {
      localStorage.removeItem(PENDING_QUESTIONS_KEY)
    }
  } catch (err) {
    console.error('未ログイン投稿の紐づけに失敗:', err)
  }
}

// 💡 実際のフォーム中身をコンポーネントとして切り出す
function AuthForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()

  // 💡 URLのクエリパラメータ（?mode=signup など）をチェックして初期状態を切り替える
  useEffect(() => {
    const mode = searchParams.get('mode')
    if (mode === 'signup') {
      setIsSignUp(true)
    } else if (mode === 'login') {
      setIsSignUp(false)
    }
  }, [searchParams])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    if (isSignUp) {
      // 会員登録
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setMessage('エラー: ' + error.message)
      } else {
        setMessage('確認メールを送信しました！メールをご確認ください。')
      }
    } else {
      // ログイン
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setMessage('ログインエラー: ' + error.message)
      } else {
        await claimPendingQuestions()
        setMessage('ログイン成功！アプリに移動します...')
        setTimeout(() => {
          router.push('/')
        }, 1000)
      }
    }
    setLoading(false)
  }

  return (
    <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-xl select-none">
      <h1 className="text-2xl font-bold text-center mb-6">
        {isSignUp ? 'アカウント作成' : 'ログイン'}
      </h1>

      <form onSubmit={handleAuth} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-1">メールアドレス</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:outline-none focus:border-purple-500"
            placeholder="your@email.com"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-1">パスワード</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:outline-none focus:border-purple-500"
            placeholder="••••••••"
          />
        </div>

        {message && (
          <p className="text-sm text-center text-purple-400">{message}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-lg transition"
        >
          {loading ? '処理中...' : isSignUp ? '登録する' : 'ログイン'}
        </button>
      </form>

      <div className="text-center mt-6">
        <button
          type="button"
          onClick={() => setIsSignUp(!isSignUp)}
          className="text-sm text-gray-400 hover:text-white underline"
        >
          {isSignUp ? 'すでにアカウントをお持ちですか？ ログイン' : 'アカウントを持っていませんか？ 新規登録'}
        </button>
      </div>
    </div>
  )
}

// 💡 ページ本体（Suspenseでラップし、画面全体の上下スクロール・バウンスを固定）
export default function AuthPage() {
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target
      if (target instanceof HTMLElement && target.closest('input, textarea, select')) {
        return
      }
      if (e.cancelable) {
        e.preventDefault()
      }
    }

    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-black text-white flex flex-col items-center justify-center p-6"
    >
      <Suspense fallback={<div className="text-gray-400 text-sm">読み込み中...</div>}>
        <AuthForm />
      </Suspense>
    </div>
  )
}