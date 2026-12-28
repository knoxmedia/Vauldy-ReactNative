export const languages = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
} as const;
export type Locale = keyof typeof languages;

export function matchLocale(raw?: string | null): Locale | null {
  const [language, ...variants] = (raw ?? "").trim().toLowerCase().split(/[-_]/);
  if (language === "zh") {
    if (variants.includes("hans")) return "zh-CN";
    return variants.some((v) => ["tw", "hk", "mo", "hant"].includes(v)) ? "zh-TW" : "zh-CN";
  }
  if (language === "jp") return "ja";
  return language === "en" || language === "ja" || language === "ko" ? language : null;
}

export function deviceLocale(): Locale {
  try {
    return matchLocale(Intl.DateTimeFormat().resolvedOptions().locale) ?? "zh-CN";
  } catch {
    return "zh-CN";
  }
}

export function loginLocale(manual: boolean, device: Locale, account?: string | null): Locale {
  return manual ? device : (matchLocale(account) ?? device);
}
