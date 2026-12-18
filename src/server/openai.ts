import OpenAI from "openai";
import type { Complete } from "./publicId";

const DAILY_LIMIT = 200;
const ONE_DAY = 24 * 60 * 60 * 1000;
let callCount = 0;
let resetAt = Date.now();

/** OPENAI_API_KEY가 없으면 undefined(대체 ID를 쓴다). 하루 200회를 넘으면 실패시켜 대체 ID로 넘긴다. */
export function makeOpenAiComplete(apiKey: string | undefined): Complete | undefined {
  if (!apiKey) return undefined;
  const client = new OpenAI({ apiKey });
  return async ({ system, user }) => {
    if (Date.now() - resetAt > ONE_DAY) {
      callCount = 0;
      resetAt = Date.now();
    }
    if (callCount >= DAILY_LIMIT) throw new Error("daily limit reached");
    callCount++;
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: 20,
    });
    return (completion.choices[0] && completion.choices[0].message.content ? completion.choices[0].message.content : "").trim();
  };
}
