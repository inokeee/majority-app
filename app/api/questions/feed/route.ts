import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
const supabase = createClient(supabaseUrl, supabaseKey);

// pgvector の文字列 "[0.01, -0.02, ...]" または配列を number[] に変換
function parseVector(raw: unknown): number[] | null {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    return raw.map(Number);
  }
  if (typeof raw === "string") {
    try {
      const cleaned = raw.trim().replace(/^\[|\]$/g, "");
      if (!cleaned) return null;
      return cleaned.split(",").map((v) => Number(v.trim()));
    } catch {
      return null;
    }
  }
  return null;
}

// 複数ベクトルの平均（好みベクトル）を計算し、L2正規化
function averageVectors(vectors: number[][]): number[] | null {
  if (vectors.length === 0) return null;
  const dim = vectors[0].length;
  const sum = new Array(dim).fill(0);

  for (const vec of vectors) {
    if (vec.length !== dim) continue;
    for (let i = 0; i < dim; i++) {
      sum[i] += vec[i];
    }
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) {
    sum[i] /= vectors.length;
    norm += sum[i] * sum[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return null;

  return sum.map((v) => v / norm);
}

// 経過時間に対する投票の勢い（急上昇スコア）を計算
function calcSurgeScore(
  q: { agree_count?: number | null; disagree_count?: number | null; created_at?: string | null },
  nowMs: number
): number {
  const totalVotes = (q.agree_count || 0) + (q.disagree_count || 0);
  if (totalVotes <= 0) return 0;

  const createdMs = q.created_at ? new Date(q.created_at).getTime() : nowMs;
  const elapsedHours = Math.max((nowMs - createdMs) / (1000 * 60 * 60), 0.5);

  const recencyDecay = Math.exp(-elapsedHours / 36);
  const velocity = totalVotes / Math.pow(elapsedHours + 2, 0.75);

  return velocity * 25 + totalVotes * recencyDecay * 1.5;
}

function pickRandomFromTop<T>(pool: T[], topK = 6): T | undefined {
  if (pool.length === 0) return undefined;
  const count = Math.min(pool.length, topK);
  const idx = Math.floor(Math.random() * count);
  return pool.splice(idx, 1)[0];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const focusId = searchParams.get("focusId");
    const excludeParam = searchParams.get("excludeIds") || "";

    // スキップ済みIDやローカル投票済みIDなど、除外対象をまとめる
    const excludedIds = new Set<string>(
      excludeParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    );

    // 1. 全お題を取得
    const { data: allQuestions, error: qError } = await supabase
      .from("questions")
      .select("*");

    if (qError || !allQuestions) {
      throw qError || new Error("お題の取得に失敗しました");
    }

    const similarityMap: Record<string, number> = {};

    // 2. ログインユーザーなら投票・ブックマーク履歴を取得し、投票済みは除外対象へ
    if (userId) {
      const [{ data: votes }, { data: bookmarks }] = await Promise.all([
        supabase
          .from("user_votes")
          .select("question_id")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("bookmarks")
          .select("question_id")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      const targetIds = new Set<string>();
      votes?.forEach((v) => {
        if (v.question_id) {
          targetIds.add(v.question_id);
          // 過去に投票済みのお題も二度と表示しない
          excludedIds.add(v.question_id);
        }
      });
      bookmarks?.forEach((b) => {
        if (b.question_id) {
          targetIds.add(b.question_id);
        }
      });

      const vectors: number[][] = [];
      const bookmarkSet = new Set(bookmarks?.map((b) => b.question_id) || []);

      for (const q of allQuestions) {
        if (!targetIds.has(q.id)) continue;
        const vec = parseVector(q.embedding);
        if (!vec) continue;

        vectors.push(vec);
        if (bookmarkSet.has(q.id)) {
          vectors.push(vec);
        }
      }

      const preferenceVector = averageVectors(vectors);

      if (preferenceVector) {
        const vectorLiteral = `[${preferenceVector.join(",")}]`;
        const { data: matched, error: rpcError } = await supabase.rpc(
          "match_questions",
          {
            query_embedding: vectorLiteral,
            match_count: 100,
            exclude_ids: [],
          }
        );

        if (!rpcError && matched) {
          for (const row of matched as { id: string; similarity: number }[]) {
            similarityMap[row.id] = row.similarity;
          }
        } else if (rpcError) {
          console.error("match_questions RPCエラー:", rpcError);
        }
      }
    }

    // 3. 投票済み・スキップ済みを完全除外し、各指標を計算
    const now = Date.now();
    const candidates = allQuestions
      .filter((q) => !excludedIds.has(q.id))
      .map((q) => {
        const { embedding: _ignored, ...cleanQuestion } = q;
        const tasteScore = typeof similarityMap[q.id] === "number" ? similarityMap[q.id] : 0;
        const surgeScore = calcSurgeScore(q, now);
        const createdMs = q.created_at ? new Date(q.created_at).getTime() : 0;
        const isHot = surgeScore >= 12;

        return {
          ...cleanQuestion,
          tasteScore,
          surgeScore,
          createdMs,
          isHot,
          score: tasteScore * 500 + surgeScore * 10,
        };
      });

    // 4. 5枚1サイクルのスロット枠制ミックス（好み 40% : 急上昇 40% : 新着・開拓 20%）
    const remaining = [...candidates];
    const mixed: typeof candidates = [];

    const takeFromSortedTop = (
      sortFn: (a: (typeof candidates)[number], b: (typeof candidates)[number]) => number,
      poolSize = 10,
      pickFromTop = 6
    ) => {
      if (remaining.length === 0) return;
      const ranked = [...remaining].sort(sortFn).slice(0, poolSize);
      const picked = pickRandomFromTop(ranked, pickFromTop);
      if (!picked) return;
      const idx = remaining.findIndex((item) => item.id === picked.id);
      if (idx !== -1) {
        remaining.splice(idx, 1);
      }
      mixed.push(picked);
    };

    while (remaining.length > 0) {
      takeFromSortedTop((a, b) => b.tasteScore - a.tasteScore, 10, 5);
      if (remaining.length === 0) break;

      takeFromSortedTop((a, b) => b.surgeScore - a.surgeScore, 10, 5);
      if (remaining.length === 0) break;

      takeFromSortedTop((a, b) => b.tasteScore - a.tasteScore, 10, 5);
      if (remaining.length === 0) break;

      takeFromSortedTop((a, b) => b.surgeScore - a.surgeScore, 10, 5);
      if (remaining.length === 0) break;

      const useNewest = mixed.length % 10 === 4;
      if (useNewest) {
        takeFromSortedTop((a, b) => b.createdMs - a.createdMs, 10, 5);
      } else {
        takeFromSortedTop((a, b) => a.tasteScore - b.tasteScore, 10, 5);
      }
    }

    let finalQuestions = mixed;
    if (focusId) {
      const focusedRaw = allQuestions.find((q) => q.id === focusId);
      if (focusedRaw) {
        const { embedding: _ignored, ...cleanFocused } = focusedRaw;
        const surgeScore = calcSurgeScore(focusedRaw, now);
        const rest = mixed.filter((q) => q.id !== focusId);
        finalQuestions = [
          {
            ...cleanFocused,
            tasteScore: typeof similarityMap[focusedRaw.id] === "number" ? similarityMap[focusedRaw.id] : 0,
            surgeScore,
            createdMs: focusedRaw.created_at ? new Date(focusedRaw.created_at).getTime() : 0,
            isHot: surgeScore >= 12,
            score: 9999999,
          },
          ...rest,
        ];
      }
    }

    return NextResponse.json({ questions: finalQuestions });
  } catch (error: any) {
    console.error("フィード取得エラー:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}