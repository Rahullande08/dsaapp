export interface MentorContext {
  topicTitle: string;
  topicDescription: string;
  whyItMatters: string;
  language: string;
  goal: string;
}

function getLlmConfig() {
  const apiKey =
    process.env.LLM_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    "";
  const provider =
    process.env.LLM_PROVIDER ||
    (process.env.GEMINI_API_KEY ? "gemini" : "openai");
  const model =
    process.env.LLM_MODEL ||
    (provider === "gemini" ? "gemini-2.0-flash" : "gpt-4o-mini");

  return { apiKey, provider, model };
}

export function isAiConfigured(): boolean {
  return Boolean(getLlmConfig().apiKey);
}

export async function generatePlanMotivationText(params: {
  templateTitle: string;
  language: string;
  goal: string;
  situation: string;
  totalTopics: number;
  totalWeeks: number;
  isCompressed: boolean;
  deterministicSummary: string;
}): Promise<string> {
  const { apiKey, provider, model } = getLlmConfig();
  if (!apiKey) return params.deterministicSummary;

  const prompt = `You are RoadMentor, a calm, encouraging coding mentor. Write 2 short sentences explaining why this roadmap order fits a ${params.situation} learning ${params.language} for ${params.goal} (${params.totalTopics} topics over ${params.totalWeeks} weeks, ${params.isCompressed ? "compressed core track" : "complete track"}). Do NOT recommend external links or problem names. Keep it warm, practical, and concise.`;

  try {
    const text = await callLlm(provider, model, apiKey, prompt);
    return text?.trim() || params.deterministicSummary;
  } catch {
    return params.deterministicSummary;
  }
}

export async function askTopicMentor(
  ctx: MentorContext,
  question: string
): Promise<{ reply: string; aiUsed: boolean }> {
  const { apiKey, provider, model } = getLlmConfig();
  if (!apiKey) {
    return {
      aiUsed: false,
      reply: `Here is a quick tip for ${ctx.topicTitle}: ${ctx.whyItMatters} Focus first on the Primary resource in the Learn section, then try the first Easy Must-do problem before checking hints.`,
    };
  }

  const systemPrompt = `You are RoadMentor's topic-scoped tutor.
Current topic: "${ctx.topicTitle}" (${ctx.language}, goal: ${ctx.goal}).
Topic summary: ${ctx.topicDescription}
Strict rule: Answer ONLY questions related to "${ctx.topicTitle}". If the student asks about unrelated topics or asks for full interview dumps, gently steer them back to "${ctx.topicTitle}". Keep answers clear, concise, and beginner-friendly.`;

  try {
    const text = await callLlm(provider, model, apiKey, `${systemPrompt}\n\nStudent question: ${question}`);
    if (text) return { reply: text.trim(), aiUsed: true };
  } catch {
    // Graceful fallback below
  }

  return {
    aiUsed: false,
    reply: `AI mentor is temporarily unavailable. For ${ctx.topicTitle}: ${ctx.topicDescription}`,
  };
}

async function callLlm(
  provider: string,
  model: string,
  apiKey: string,
  prompt: string
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 280, temperature: 0.4 },
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
    }

    const baseUrl =
      process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 280,
        temperature: 0.4,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.choices?.[0]?.message?.content ?? null;
  } finally {
    clearTimeout(timer);
  }
}
