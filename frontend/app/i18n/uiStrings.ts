import enMessages from "../../messages/en.json";
import mrMessages from "../../messages/mr.json";
import hiMessages from "../../messages/hi.json";

export type UiLanguage = "mr" | "en" | "hi";

const STATIC_UI_MESSAGES: Record<UiLanguage, Record<string, string>> = {
  mr: mrMessages,
  en: enMessages,
  hi: hiMessages,
};

/**
 * Pure hardcoded JSON dictionary lookup for UI shell labels (en / mr / hi).
 * Zero network or model calls are ever made during language switching.
 */
export function getUiString(lang: UiLanguage, key: string): string {
  return STATIC_UI_MESSAGES[lang]?.[key] || enMessages[key as keyof typeof enMessages] || key;
}
