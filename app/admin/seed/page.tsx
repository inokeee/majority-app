'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Copy, Check, Sparkles, Share2, ArrowLeft, AlertCircle, ExternalLink } from 'lucide-react';

interface CreatedQuestion {
  id: string;
  title: string;
  agree_label: string;
  disagree_label: string;
  quote_text?: string;
  source_url?: string;
}

const SECRET_STORAGE_KEY = 'commoniche_admin_seed_secret';

const GROK_PROMPT = `今日、日本のXで賛否両論になっている話題を3つピックアップし、他の説明文や挨拶は省いて以下のJSON配列形式だけで出力して。
- title: 2択のお題（何が論点か一目でわかる質問文・34〜50文字）
- agree_label: 賛成側のラベル（投票後1行表示でも伝わる表現・8〜18文字）
- disagree_label: 反対側のラベル（投票後1行表示でも伝わる表現・8〜18文字）
- agree_count: X上の反応をもとにした賛成側の票数目安（10〜80の整数）
- disagree_count: X上の反応をもとにした反対側の票数目安（10〜80の整数）
- agree_comments: 賛成派の代表的な意見の要約（2件・配列・各35〜55文字で結論と理由を入れる）
- disagree_comments: 反対派の代表的な意見の要約（2件・配列・各35〜55文字で結論と理由を入れる）
- quote_text: Xで話題の元投稿を引用リポストする時の短いコメント（リンクは入れず60〜100文字。最後に「どっちが多数派か？リプ欄👇のリンクから確かめてみよう👀」のように誘導する）
- source_url: 元になったXの投稿URL（正確なURLがわかる場合のみ。わからなければ空文字""）

出力例:
[
  {
    "title": "衆院の比例定数31削減は賛成？反対？",
    "agree_label": "削減に賛成",
    "disagree_label": "慎重・反対",
    "agree_count": 42,
    "disagree_count": 55,
    "agree_comments": [
      "歳費や議会コストを抑える改革としてまず進めるべき",
      "定数削減で政治の効率化と緊張感につながると思う"
    ],
    "disagree_comments": [
      "地方や少数意見の受け皿が減り民意が反映されにくい",
      "定数よりも議員特権や制度改革を先に議論すべき"
    ],
    "quote_text": "これ結構意見割れてるね。コスト削減か、地方や少数意見の維持か、どっちが多数派か？リプ欄👇のリンクから確かめてみよう👀",
    "source_url": "https://x.com/..."
  }
]`;

function normalizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u201C\u201D\u201E\u201F\u301D\u301E\u301F\uFF02]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\uFF07]/g, "'")
    .replace(/\uFF0C/g, ',')
    .replace(/\uFF1A/g, ':');
}

function escapeRawNewlinesInStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      out += '\\n';
      continue;
    }
    out += ch;
  }
  return out;
}

function removeTrailingCommasOutsideStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (!inString && ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (input[j] === '}' || input[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function extractStringArrayByKey(block: string, key: string): string[] {
  const match = block.match(new RegExp(`"?${key}"?\\s*:\\s*\\[([\\s\\S]*?)\\]`));
  if (!match || !match[1]) return [];
  const rawList = match[1];
  const results: string[] = [];
  const re = /"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rawList)) !== null) {
    const val = m[1].trim();
    if (val) results.push(val);
  }
  return results;
}

function extractNumberByKey(block: string, key: string, fallback: number): number {
  const match = block.match(new RegExp(`"?${key}"?\\s*:\\s*(\\d+)`));
  if (!match || !match[1]) return fallback;
  const num = Number(match[1]);
  return Number.isFinite(num) ? num : fallback;
}

function extractStringByKey(block: string, key: string): string {
  const match = block.match(new RegExp(`"?${key}"?\\s*:\\s*"([^"]*)"`));
  return match && match[1] ? match[1].trim() : '';
}

function rescueObjectsByPattern(text: string): any[] {
  const parts = text.split(/(?="?\s*title"?\s*:)/);
  const items: any[] = [];

  for (const part of parts) {
    if (!/title/i.test(part)) continue;
    const title = extractStringByKey(part, 'title');
    const agreeLabel = extractStringByKey(part, 'agree_label');
    const disagreeLabel = extractStringByKey(part, 'disagree_label');
    if (!title || !agreeLabel || !disagreeLabel) continue;

    items.push({
      title,
      agree_label: agreeLabel,
      disagree_label: disagreeLabel,
      agree_count: extractNumberByKey(part, 'agree_count', 50),
      disagree_count: extractNumberByKey(part, 'disagree_count', 50),
      agree_comments: extractStringArrayByKey(part, 'agree_comments'),
      disagree_comments: extractStringArrayByKey(part, 'disagree_comments'),
      quote_text: extractStringByKey(part, 'quote_text'),
      source_url: extractStringByKey(part, 'source_url'),
    });
  }

  return items;
}

function extractJsonArray(raw: string): {
  items: any[];
  rescuedCount: number;
  failedChunks: number;
} {
  let cleaned = normalizeText(raw).trim();

  const codeBlockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    cleaned = codeBlockMatch[1].trim();
  }

  const startArr = cleaned.indexOf('[');
  const endArr = cleaned.lastIndexOf(']');
  if (startArr !== -1 && endArr !== -1 && endArr > startArr) {
    cleaned = cleaned.slice(startArr, endArr + 1);
  } else {
    const startObj = cleaned.indexOf('{');
    const endObj = cleaned.lastIndexOf('}');
    if (startObj !== -1 && endObj !== -1 && endObj > startObj) {
      cleaned = `[${cleaned.slice(startObj, endObj + 1)}]`;
    }
  }

  cleaned = removeTrailingCommasOutsideStrings(escapeRawNewlinesInStrings(cleaned));

  try {
    const parsed = JSON.parse(cleaned);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return { items, rescuedCount: 0, failedChunks: 0 };
  } catch (arrayErr: any) {
    const inner = cleaned.startsWith('[') && cleaned.endsWith(']') ? cleaned.slice(1, -1) : cleaned;
    const chunks: string[] = [];
    let depth = 0;
    let start = -1;
    let inString = false;
    let escaped = false;

    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === '{') {
        if (depth === 0) start = i;
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0 && start !== -1) {
          chunks.push(inner.slice(start, i + 1));
          start = -1;
        }
      }
    }

    const items: any[] = [];
    let failedChunks = 0;
    for (const chunk of chunks) {
      try {
        const normChunk = removeTrailingCommasOutsideStrings(
          escapeRawNewlinesInStrings(normalizeText(chunk))
        );
        items.push(JSON.parse(normChunk));
      } catch {
        failedChunks++;
      }
    }

    if (items.length > 0) {
      return { items, rescuedCount: items.length, failedChunks };
    }

    const patternItems = rescueObjectsByPattern(cleaned);
    if (patternItems.length > 0) {
      return { items: patternItems, rescuedCount: patternItems.length, failedChunks: 0 };
    }

    throw new Error(`${arrayErr?.message || 'JSON.parse失敗'} / 先頭: ${cleaned.slice(0, 140)}`);
  }
}

export default function AdminSeedPage() {
  const [secret, setSecret] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [createdList, setCreatedList] = useState<CreatedQuestion[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedQuoteId, setCopiedQuoteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SECRET_STORAGE_KEY);
      if (saved) setSecret(saved);
    } catch {}
  }, []);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(GROK_PROMPT);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      alert('コピーに失敗しました');
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!secret.trim()) {
      setErrorMsg('管理者用の合言葉を入力してください');
      return;
    }
    if (!jsonText.trim()) {
      setErrorMsg('GrokからコピーしたJSONを貼り付けてください');
      return;
    }

    let items: any[];
    let rescuedCount = 0;
    let failedChunks = 0;
    try {
      ({ items, rescuedCount, failedChunks } = extractJsonArray(jsonText));
    } catch (err: any) {
      setErrorMsg(`JSONの読み取りに失敗しました: ${err?.message || '不明なエラー'}`);
      return;
    }

    if (rescuedCount > 0) {
      setNoticeMsg(
        failedChunks > 0
          ? `一部崩れを除外して ${items.length}件を救済抽出しました（${failedChunks}件スキップ）。`
          : `配列の軽微な崩れを自動修復して ${items.length}件を抽出しました。`
      );
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/seed-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': secret.trim(),
        },
        body: JSON.stringify({ items }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '登録に失敗しました');
        return;
      }

      try {
        localStorage.setItem(SECRET_STORAGE_KEY, secret.trim());
      } catch {}

      setCreatedList(data.created || []);
      setJsonText('');
    } catch (e: any) {
      setErrorMsg(e?.message || '通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = async (q: CreatedQuestion) => {
    const url = `${window.location.origin}/?focus=${q.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(q.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert(url);
    }
  };

  const handleCopyQuote = async (q: CreatedQuestion) => {
    const text = q.quote_text || 'これみんなどっち派？投票リンクはリプ欄へ👇';
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuoteId(q.id);
      setTimeout(() => setCopiedQuoteId(null), 2000);
    } catch {
      alert(text);
    }
  };

  const handleOpenX = (q: CreatedQuestion) => {
    const shareUrl = `${window.location.origin}/?focus=${q.id}`;
    const text = [
      '多数派はどっちか、コモニッチで確認しよう！',
      '',
      `「${q.title}」`,
      `⭕ ${q.agree_label} vs ❌ ${q.disagree_label}`,
      '',
      '#Commoniche #コモニッチ',
      shareUrl,
    ].join('\n');
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <main className="min-h-[100dvh] bg-slate-950 text-white p-4 pb-24 font-sans">
      <div className="max-w-md mx-auto space-y-5">
        <div className="flex items-center justify-between pt-2">
          <Link
            href="/"
            className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>閲覧に戻る</span>
          </Link>
          <span className="text-[11px] font-black tracking-wider text-indigo-400 bg-indigo-500/10 border border-indigo-500/30 px-2.5 py-1 rounded-full">
            ADMIN SEED
          </span>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <p className="text-xs font-black text-white">① Grok用プロンプトをコピー</p>
          <button
            onClick={handleCopyPrompt}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          >
            {copiedPrompt ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">コピーしました！Grokに貼ってください</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Grokに投げる質問文をコピー</span>
              </>
            )}
          </button>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-black text-white">② JSONを貼り付けて一括投稿</p>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400">
              合言葉（初回のみ入力・スマホに自動保存）
            </label>
            <input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="ADMIN_SEED_SECRET"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-base sm:text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder="ここにGrokの返答をまるごとコピペ（```json ... ``` のままでもOK）"
            rows={7}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-base sm:text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
          />

          {noticeMsg && (
            <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-xl p-2.5">
              {noticeMsg}
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-xl p-2.5 break-all">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 text-white font-black rounded-xl text-xs shadow-lg transition flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isSubmitting ? '登録中...' : 'お題＋比率＋コメントを一括登録する'}</span>
          </button>
        </div>

        {createdList.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-black text-emerald-400 px-1">
              ✅ {createdList.length}件のお題を登録しました！
            </p>
            {createdList.map((q) => (
              <div
                key={q.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold text-white leading-snug">{q.title}</p>
                <div className="flex gap-2 text-[10px] text-slate-400">
                  <span>⭕ {q.agree_label}</span>
                  <span>/</span>
                  <span>❌ {q.disagree_label}</span>
                </div>

                {q.quote_text && (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 text-[11px] text-slate-300 leading-relaxed">
                    {q.quote_text}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleCopyQuote(q)}
                    className="py-2 bg-indigo-600/90 hover:bg-indigo-500 text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition"
                  >
                    {copiedQuoteId === q.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>引用文コピー済</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>引用文をコピー</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleCopyLink(q)}
                    className="py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition"
                  >
                    {copiedId === q.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">リンク済</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>お題リンク</span>
                      </>
                    )}
                  </button>
                </div>

                <div className={`grid gap-2 ${q.source_url && /^https?:\/\//.test(q.source_url) ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {q.source_url && /^https?:\/\//.test(q.source_url) && (
                    <a
                      href={q.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-sky-300 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>元ポストを開く</span>
                    </a>
                  )}

                  <button
                    onClick={() => handleOpenX(q)}
                    className="py-2 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>通常X投稿</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}