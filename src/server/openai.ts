import OpenAI from "openai";
import type { Complete } from "./publicId";
import type { RadioAiComplete, RadioAiPrompt } from "./radioAi";

/** 결과 아이디와 라디오 문장에 같이 쓰는 모델. 바꿀 때는 여기만 고친다(env로 읽지 않는다). */
export const OPENAI_MODEL = "gpt-5.4-mini";

const DAILY_LIMIT = 200;
const ONE_DAY = 24 * 60 * 60 * 1000;
let callCount = 0;
let resetAt = Date.now();

/** 아이디와 라디오 문장이 함께 쓰는 하루 호출 수. 넘으면 throw해서 각자 대체 경로로 간다. */
function takeDailyQuota() {
  if (Date.now() - resetAt > ONE_DAY) {
    callCount = 0;
    resetAt = Date.now();
  }
  if (callCount >= DAILY_LIMIT) throw new Error("daily limit reached");
  callCount++;
}

const contentOf = (completion: OpenAI.Chat.Completions.ChatCompletion) =>
  (completion.choices[0] && completion.choices[0].message.content ? completion.choices[0].message.content : "").trim();

/** OPENAI_API_KEY가 없으면 undefined(대체 ID를 쓴다). 하루 200회를 넘으면 실패시켜 대체 ID로 넘긴다. */
export function makeOpenAiComplete(apiKey: string | undefined): Complete | undefined {
  if (!apiKey) return undefined;
  // 봉인이 OpenAI 지연에 묶이지 않게 짧게 끊는다(실패하면 대체 ID)
  const client = new OpenAI({ apiKey, timeout: 6000, maxRetries: 0 });
  return async ({ system, user }) => {
    takeDailyQuota();
    const completion = await client.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      // GPT-5 계열은 max_tokens 대신 max_completion_tokens를 받고 temperature를 받지 않는다
      max_completion_tokens: 40,
      reasoning_effort: "none",
    });
    return contentOf(completion);
  };
}

/** 라디오 문장 요청 본문. 실제 호출 확인 스크립트도 같은 값을 쓴다. */
export function radioAiRequest({ system, user }: RadioAiPrompt): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  return {
    model: OPENAI_MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
    // 코너 한마디 2줄·끼어드는 말 8개·편지 8줄이 한국어로 들어갈 자리
    max_completion_tokens: 2600,
    reasoning_effort: "none",
  };
}

/** JSON 한 덩어리를 받는다. 키가 없으면 undefined(라디오는 AI 없이 나간다). */
export function makeOpenAiJson(apiKey: string | undefined): RadioAiComplete | undefined {
  if (!apiKey) return undefined;
  const client = new OpenAI({ apiKey, maxRetries: 1 });
  return async ({ system, user, signal }) => {
    takeDailyQuota();
    const completion = await client.chat.completions.create(radioAiRequest({ system, user }), { signal });
    return contentOf(completion);
  };
}
