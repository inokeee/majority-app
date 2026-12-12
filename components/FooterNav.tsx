'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { X, Lock, LogIn, UserPlus } from 'lucide-react'

export default function FooterNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  // 未ログイン時に表示するモーダルの状態管理 ('analytics' | null)
  const [authModalType, setAuthModalType] = useState<'analytics' | null>(null)

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setIsLoggedIn(!!session)
    }

    checkUser()

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session)
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  const handleProtectedClick = (e: React.MouseEvent, type: 'analytics') => {
    if (!isLoggedIn) {
      e.preventDefault()
      setAuthModalType(type)
    }
  }

  // アカウントボタンの遷移先
  const accountLink = isLoggedIn ? '/profile' : '/auth'
  const isAccountActive = pathname === '/profile' || pathname === '/auth' || pathname === '/settings'

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 text-white py-2 px-4 flex justify-around items-center z-50">
        {/* ① アカウント */}
        <Link 
          href={accountLink} 
          className={`flex flex-col items-center text-[10px] sm:text-xs ${isAccountActive ? 'text-purple-400 font-bold' : 'text-gray-400 hover:text-white'}`}
        >
          <span className="text-lg mb-0.5">👤</span>
          アカウント
        </Link>

        {/* ② 投稿（未ログインでも遷移可能） */}
        <Link 
          href="/create" 
          className={`flex flex-col items-center text-[10px] sm:text-xs ${pathname === '/create' ? 'text-purple-400 font-bold' : 'text-gray-400 hover:text-white'}`}
        >
          <span className="text-lg mb-0.5">➕</span>
          投稿
        </Link>

        {/* ③ 閲覧（トップ画面） */}
        <Link 
          href="/" 
          className={`flex flex-col items-center text-[10px] sm:text-xs ${pathname === '/' ? 'text-purple-400 font-bold' : 'text-gray-400 hover:text-white'}`}
        >
          <span className="text-lg mb-0.5">👀</span>
          閲覧
        </Link>

        {/* ④ 診断 */}
        <Link 
          href="/analytics" 
          onClick={(e) => handleProtectedClick(e, 'analytics')}
          className={`flex flex-col items-center text-[10px] sm:text-xs ${pathname === '/analytics' ? 'text-purple-400 font-bold' : 'text-gray-400 hover:text-white'}`}
        >
          <span className="text-lg mb-0.5">📊</span>
          診断
        </Link>
      </nav>

      {/* 未ログイン時の案内モーダル */}
      {authModalType && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gray-900 border border-gray-800 rounded-3xl p-6 space-y-5 shadow-2xl relative">
            <button
              onClick={() => setAuthModalType(null)}
              className="absolute top-4 right-4 p-1 rounded-full bg-gray-800 text-gray-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 bg-purple-500/10 border border-purple-500/20 rounded-2xl flex items-center justify-center mx-auto text-purple-400">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-white">
                診断結果の閲覧にはログインが必要です
              </h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Commonicheをもっと楽しむために、アカウントにログインするか、新しくアカウントを作成してください。
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                onClick={() => {
                  setAuthModalType(null)
                  router.push('/auth?mode=login')
                }}
                className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-lg shadow-purple-900/30"
              >
                <LogIn className="w-4 h-4" />
                ログインする
              </button>
              
              <button
                onClick={() => {
                  setAuthModalType(null)
                  router.push('/auth?mode=signup')
                }}
                className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                アカウントを作成する
              </button>
            </div>

            <div className="text-center pt-1">
              <button
                onClick={() => setAuthModalType(null)}
                className="text-[11px] text-gray-500 hover:text-gray-400 underline"
              >
                あとにする
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}