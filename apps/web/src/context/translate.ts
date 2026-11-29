import { translations, phraseTranslations, type SupportedLanguage } from './translations';
import uiTranslations from './uiTranslations.json';

// Tham số nội suy truyền vào chuỗi dịch có placeholder dạng {key}
export type TranslationParams = Record<string, string | number | null | undefined>;
type Entry = Partial<Record<SupportedLanguage, string>>;
const catalog: Record<string, Entry> = uiTranslations;
// Bảng ánh xạ mã ngôn ngữ sang chuẩn locale để định dạng ngày/giờ
export const LANGUAGE_LOCALES: Record<SupportedLanguage, string> = {
  vi: 'vi-VN', en: 'en-US', ja: 'ja-JP',
};
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
// Chuẩn hóa chuỗi mã ngôn ngữ đầu vào (vd: vi-VN, jp, en_US) về mã SupportedLanguage
export function normalizeLanguage(value: unknown): SupportedLanguage | undefined {
  if (typeof value !== 'string') return undefined;
  const code = value.toLowerCase().split(/[-_]/)[0];
  if (code === 'vi' || code === 'vn') return 'vi';
  if (code === 'ja' || code === 'jp') return 'ja';
  if (code === 'en') return 'en';
  return undefined;
}
// Xây dựng bảng tra cứu bí danh (alias) không phân biệt hoa thường từ các từ điển tĩnh
const aliases = new Map<string, Entry>();
for (const table of [translations, phraseTranslations]) {
  for (const key of new Set(Object.values(table).flatMap(Object.keys))) {
    const entry: Entry = { vi: table.vi[key], en: table.en[key], ja: table.ja[key] };
    for (const value of [key, ...Object.values(entry)]) {
      if (value && !aliases.has(normalize(value))) aliases.set(normalize(value), entry);
    }
  }
}
for (const [key, entry] of Object.entries(catalog)) {
  for (const value of [key, ...Object.values(entry)]) {
    if (value) aliases.set(normalize(value), { ...aliases.get(normalize(value)), ...entry });
  }
}
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Biên dịch các mẫu câu chứa placeholder {param} thành RegExp để dịch lại cả thông báo đã lưu trong State
const templates: Array<{ pattern: RegExp; names: string[]; entry: Entry }> = [];
for (const entry of Object.values(catalog)) {
  for (const source of Object.values(entry)) {
    if (!source || !/\{\w+\}/.test(source) || !/[\p{L}]/u.test(source.replace(/\{\w+\}/g, ''))) continue;
    const names: string[] = [];
    let offset = 0;
    let pattern = '^';
    for (const match of source.matchAll(/\{(\w+)\}/g)) {
      pattern += escapeRegex(source.slice(offset, match.index)) + '([\\s\\S]*?)';
      names.push(match[1]);
      offset = match.index + match[0].length;
    }
    pattern += escapeRegex(source.slice(offset)) + '$';
    templates.push({ pattern: new RegExp(pattern, 'iu'), names, entry });
  }
}

// Dịch chuỗi văn bản giao diện (UI) theo ngôn ngữ đã chọn, giữ nguyên nội dung do người dùng nhập
export function translateText(language: SupportedLanguage, keyOrPhrase: string, fallback?: string, params?: TranslationParams): string {
  if (!keyOrPhrase || typeof keyOrPhrase !== 'string') return '';
  const lookup = (text: string) => {
    const key = text.trim();
    return catalog[key]?.[language] || translations[language][key]
      || phraseTranslations[language][key] || aliases.get(normalize(key))?.[language];
  };
  let result = lookup(keyOrPhrase) || (fallback ? lookup(fallback) : undefined);
  // Tái tạo tham số từ thông báo đã lưu trong State để đổi ngôn ngữ cập nhật ngay các phản hồi đang hiển thị
  if (!result) {
    for (const template of templates) {
      const match = template.pattern.exec(keyOrPhrase);
      if (!match || !template.entry[language]) continue;
      const values = Object.fromEntries(template.names.map((name, i) => [name, match[i + 1]]));
      result = template.entry[language]!.replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder);
      break;
    }
  }
  result ??= fallback ?? keyOrPhrase;
  return result.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    params && Object.prototype.hasOwnProperty.call(params, key) ? String(params[key] ?? '') : placeholder);
}

// Định dạng chuỗi ngày ISO từ API theo locale của ngôn ngữ hiện tại mà không cần gọi lại API
export function formatLocalizedDate(language: SupportedLanguage, value: string, options?: Intl.DateTimeFormatOptions): string {
  if (!/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return translateText(language, value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(LANGUAGE_LOCALES[language], options);
}

// Định dạng chuỗi giờ:phút từ timestamp ISO theo locale của ngôn ngữ hiện tại
export function formatLocalizedTime(language: SupportedLanguage, value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return translateText(language, value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString(LANGUAGE_LOCALES[language], { hour: '2-digit', minute: '2-digit' });
}
