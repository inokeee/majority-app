import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
const supabase = createClient(supabaseUrl, supabaseKey);

// -2〜+2 の整数に丸めるヘルパー
function clampScore(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-2, Math.min(2, Math.round(num)));
}

function normalizeScores(raw: any) {
  return {
    axis1: clampScore(raw?.axis1),
    axis2: clampScore(raw?.axis2),
    axis3: clampScore(raw?.axis3),
  };
}

// Gemini Embedding API (gemini-embedding-001 / 768次元) でテキストをベクトル化
async function generateEmbedding(text: string): Promise<number[] | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    console.warn("GEMINI_API_KEY が未設定のため embedding をスキップします。");
    return null;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "models/gemini-embedding-001",
          content: {
            parts: [{ text }],
          },
          outputDimensionality: 768,
        }),
      }
    );

    const data = await res.json();
    if (!res.ok || !data?.embedding?.values) {
      console.error(
        "Gemini Embeddingエラー:",
        data?.error?.message || data?.error || `HTTP ${res.status}`
      );
      return null;
    }

    return data.embedding.values as number[];
  } catch (err) {
    console.error("Embedding生成中の通信エラー:", err);
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, agree_label, disagree_label, category, user_id } = body;

    if (!title || !agree_label || !disagree_label) {
      return NextResponse.json(
        { error: "必須項目が足りません" },
        { status: 400 }
      );
    }

    let optionAScores = { axis1: 0, axis2: 0, axis3: 0 };
    let optionBScores = { axis1: 0, axis2: 0, axis3: 0 };

    const apiKey = process.env.GROQ_API_KEY;

    if (apiKey) {
      try {
        const prompt = `以下の二択のお題について、それぞれの選択肢を選んだ場合の回答者の心理的傾向（3つの判断軸のスコア）を -2 から +2 の整数で評価してください。

【お題】
タイトル: "${title}"
選択肢A (賛成側): "${agree_label}"
選択肢B (反対側): "${disagree_label}"

【評価する3つの軸】
1. axis1 (行動エネルギー): +2(理想追求・攻め) 〜 -2(リスク回避・守り)
2. axis2 (価値基準): +2(共感・ハート重視) 〜 -2(合理・ロジック重視)
3. axis3 (パーソナル距離): +2(シェア・一体型) 〜 -2(自分軸・自律型)

必ず以下のJSON形式のみで返してください（余計な文字は一切含めないこと）：
{
  "option_a_scores": { "axis1": 数値, "axis2": 数値, "axis3": 数値 },
  "option_b_scores": { "axis1": 数値, "axis2": 数値, "axis3": 数値 }
}`;

        const aiResponse = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: "openai/gpt-oss-20b",
              temperature: 0.2,
              response_format: { type: "json_object" },
              messages: [
                {
                  role: "system",
                  content:
                    "あなたは心理傾向スコアリングのアシスタントです。指定されたJSON形式のみを出力してください。",
                },
                {
                  role: "user",
                  content: prompt,
                },
              ],
            }),
          }
        );

        const aiData = await aiResponse.json();

        if (!aiResponse.ok || aiData?.error) {
          console.error(
            "Groq APIエラー:",
            aiData?.error?.message || `HTTP ${aiResponse.status}`
          );
        } else {
          const textResult = aiData?.choices?.[0]?.message?.content;
          if (textResult) {
            const parsed = JSON.parse(textResult);
            if (parsed.option_a_scores) {
              optionAScores = normalizeScores(parsed.option_a_scores);
            }
            if (parsed.option_b_scores) {
              optionBScores = normalizeScores(parsed.option_b_scores);
            }
          }
        }
      } catch (aiError) {
        console.error("AIタギング中の通信・パースエラー:", aiError);
      }
    }

    // お題の「意味」をベクトル化
    const embeddingText = `お題: ${title} / 選択肢A: ${agree_label} / 選択肢B: ${disagree_label}`;
    const embedding = await generateEmbedding(embeddingText);

    const insertPayload: Record<string, any> = {
      title,
      agree_label,
      disagree_label,
      category: category || "general",
      option_a_scores: optionAScores,
      option_b_scores: optionBScores,
      user_id: user_id || null,
      agree_count: 0,
      disagree_count: 0,
    };

    if (embedding) {
      insertPayload.embedding = embedding;
    }

    const { data, error } = await supabase
      .from("questions")
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("お題投稿エラー:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}