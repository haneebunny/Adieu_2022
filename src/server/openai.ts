import OpenAI from "openai";
import type { RadioAiComplete, RadioAiPrompt } from "./radioAi";

/** 라디오 문장에 쓰는 모델. 바꿀 때는 여기만 고친다(env로 읽지 않는다). 결과 아이디는 AI를 쓰지 않는다. */
export const OPENAI_MODEL = "gpt-5.4-mini";

const DAILY_LIMIT = 200;
const ONE_DAY = 24 * 60 * 60 * 1000;
let callCount = 0;
let resetAt = Date.now();

/** 라디오 문장의 하루 호출 수. 넘으면 throw해서 AI 없이(대본만으로) 봉인한다. */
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
