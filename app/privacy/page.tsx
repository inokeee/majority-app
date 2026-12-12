'use client';

import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Flame } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4 pb-24 font-sans select-none relative">
      
      {/* ヘッダー */}
      <div className="w-full max-w-sm flex items-center justify-between z-20 px-2 pt-2 mb-6 border-b border-slate-800 pb-3">
        {/* 💡 設定画面（/settings）へ戻るように修正 */}
        <Link href="/settings" className="p-2 text-slate-400 hover:text-white transition">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-black tracking-widest bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
            PRIVACY POLICY
          </span>
        </div>
        <div className="w-9" />
      </div>

      {/* 本文エリア */}
      <div className="w-full max-w-sm bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-6 text-slate-300 text-xs leading-relaxed shadow-xl">
        
        <div className="space-y-2 border-b border-slate-800 pb-4">
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            <Flame className="w-4 h-4 text-rose-500 fill-rose-500" />
            プライバシーポリシー
          </h1>
          <p className="text-[11px] text-slate-400">
            当サービス（以下「当サイト」）における、ユーザーの個人情報およびアクセスデータの取扱いについて以下の通り定めます。
          </p>
        </div>

        {/* 1. 広告の配信について（Google AdSense用必須項目） */}
        <section className="space-y-2">
          <h2 className="text-xs font-black text-indigo-400">1. 第三者配信広告サービスについて</h2>
          <p>
            当サイトでは、第三者配信の広告サービス（Google AdSense等）を利用しています。
          </p>
          <p>
            このような広告配信事業者は、ユーザーの興味に応じた商品やサービスの広告を表示するため、当サイトや他サイトへのアクセスに関する情報「Cookie」（氏名、住所、メール アドレス、電話番号は含まれません）を使用することがあります。
          </p>
          <p className="text-[11px] text-slate-400 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
            Google広告に関する詳細や、このような情報が広告配信事業者に使用されないようにする方法については、
            <a 
              href="https://policies.google.com/technologies/ads?hl=ja" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-indigo-400 underline font-bold hover:text-indigo-300 ml-1"
            >
              Googleのポリシーと規約
            </a> 
            をご覧ください。
          </p>
        </section>

        {/* 2. アクセス解析ツールについて */}
        <section className="space-y-2">
          <h2 className="text-xs font-black text-indigo-400">2. アクセス解析ツールについて</h2>
          <p>
            当サイトでは、サイトの改善や利用状況の把握を目的として、アクセス解析ツールを利用する場合があります。
          </p>
          <p>
            これらのツールはトラフィックデータの収集のためにCookieを使用しています。トラフィックデータは匿名で収集されており、個人を特定するものではありません。Cookieを無効にすることで収集を拒否することが可能です。
          </p>
        </section>

        {/* 3. 個人情報の利用目的 */}
        <section className="space-y-2">
          <h2 className="text-xs font-black text-indigo-400">3. データの保管と安全管理</h2>
          <p>
            当サイトでは、ユーザーが作成したお題、回答データ、コメント、およびお気に入り情報をデータベース（Supabase）に保存します。これらのデータはサービスの提供・維持および品質向上の目的にのみ利用し、法令に基づく場合を除き第三者に開示することはありません。
          </p>
        </section>

        {/* 4. 免責事項 */}
        <section className="space-y-2">
          <h2 className="text-xs font-black text-indigo-400">4. 免責事項</h2>
          <p>
            当サイトに掲載されているコンテンツ・情報につきまして、可能な限り正確な情報を掲載するよう努めておりますが、誤情報が紛れ込んだり、情報が古くなっていることもございます。当サイトに掲載された内容によって生じた損害等の一切の責任を負いかねますのでご了承ください。
          </p>
        </section>

        {/* 5. お問い合わせ */}
        <section className="space-y-2 pt-2 border-t border-slate-800">
          <h2 className="text-xs font-black text-indigo-400">5. お問い合わせ</h2>
          <p>
            当サイトのプライバシーポリシーやデータの取扱いに関するお問い合わせは、公式SNSアカウントまたは指定の連絡先までお願いいたします。
          </p>
        </section>

        <div className="text-[10px] text-slate-500 text-center pt-2 font-mono">
          制定日: 2026年11月9日
        </div>

      </div>

    </main>
  );
}