import { de, type I18nKey } from "./de";

export type { I18nKey };

/** Looks up a UI text and fills {placeholders}. */
export function t(key: I18nKey | string, params: Record<string, string | number> = {}): string {
  const template: string = (de as Record<string, string>)[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
