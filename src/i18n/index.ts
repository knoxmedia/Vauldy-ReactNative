import { useCallback } from "react";
import { useAuthStore } from "@/store/auth";
import { deviceLocale, matchLocale, type Locale } from "./locale";
import zhCN from "./zh-CN";
import zhTW from "./zh-TW";
import en from "./en";
import ja from "./ja";
import ko from "./ko";

export { languages, type Locale } from "./locale";
export type MessageKey = keyof typeof zhCN;
const catalogs: Record<Locale, Record<MessageKey, string>> = { "zh-CN": zhCN, "zh-TW": zhTW, en, ja, ko };

const current = (s: ReturnType<typeof useAuthStore.getState>) =>
  (s.token && matchLocale(s.uiLocale)) || s.localLanguage || deviceLocale();
export function useLocale() {
  return useAuthStore(current);
}
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, number | string>) {
  const template = catalogs[locale][key] ?? en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (original, name: string) => {
    const v = vars?.[name];
    return typeof v === "number" ? v.toLocaleString(locale) : (v ?? original);
  });
}
export function t(key: MessageKey, vars?: Record<string, number | string>) {
  return translate(current(useAuthStore.getState()), key, vars);
}
export function useT() {
  const locale = useLocale();
  return useCallback(
    (key: MessageKey, vars?: Record<string, number | string>) => translate(locale, key, vars),
    [locale],
  );
}
