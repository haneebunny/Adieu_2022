import { JosaPair, pickJosa } from "./josa";

export type Vars = Record<string, string | string[]>;

const TOKEN = /\{([a-zA-Z0-9_.]+)(?:\[(\d+)\])?(?:\|(이가|을를|은는|나열))?\}/g;

/** 템플릿을 채운다. 참조한 값이 비었거나 조사를 고를 수 없으면 null. */
export function fill(template: string, vars: Vars): string | null {
  let failed = false;
  const out = template.replace(TOKEN, (_m, key: string, index?: string, mod?: string) => {
    const raw = vars[key];
    let value: string;
    if (Array.isArray(raw)) value = index !== undefined ? raw[Number(index)] || "" : raw.join(", ");
    else value = raw || "";
    value = value.trim();
    if (!value) {
      failed = true;
      return "";
    }
    if (mod === "이가" || mod === "을를" || mod === "은는") {
      const josa = pickJosa(value, mod as JosaPair);
      if (josa === null) {
        failed = true;
        return "";
      }
      return value + josa;
    }
    return value;
  });
  return failed ? null : out;
}
