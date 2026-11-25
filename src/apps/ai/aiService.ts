import { GoogleGenAI } from "@google/genai";
import { AiError } from "./aiError";

// TASK-03のローカル検証用。実Gemini接続時は、この関数の呼び出しを差し替える。
export function generateMockAiResponse(): string {
  return "これはローカル検証用の模擬回答です。";
}
export async function generateAiResponse(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  const failureMessage = "AIの回答を取得できませんでした。";

  if (!apiKey || !model) {
    throw new AiError(502, "AI_FAILED", failureMessage);
  }

  try {
    const client = new GoogleGenAI({
      apiKey,
      vertexai: false,
      httpOptions: {
        timeout: 30_000,
        retryOptions: { attempts: 1 },
      },
    });

    const result = await client.models.generateContent({
      model,
      contents: prompt,
      config: { maxOutputTokens: 1_024 },
    });

    return result.text ?? "";
  } catch {
    throw new AiError(502, "AI_FAILED", failureMessage);
  }
}