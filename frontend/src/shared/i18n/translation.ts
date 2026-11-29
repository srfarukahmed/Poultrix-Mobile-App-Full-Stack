import type { Language } from "../../domain/types";
import { bn } from "./locales/bn";
export const asciiDigits = (value: string) =>
  value.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)));
export const localizedDigits = (value: string, language: Language) =>
  language === "bn"
    ? value.replace(/[0-9]/g, (c) => "০১২৩৪৫৬৭৮৯"[Number(c)])
    : value;
const normalize = (v: string) => v.replace(/\s+/g, " ").trim().toLowerCase();
const exact = new Map(Object.entries(bn).map(([k, v]) => [normalize(k), v]));
const phrases = Object.entries(bn)
  .sort((a, b) => b[0].length - a[0].length)
  .filter(([en]) => en.length >= 2)
  .map(
    ([en, text]) =>
      [
        new RegExp(
          "(?<![A-Za-z])" +
            en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
            "(?![A-Za-z])",
          "gi",
        ),
        text,
      ] as const,
  );
const cache = new Map<string, string>();
export function translate(value: string, language: Language): string {
  if (language === "en") return value.replace(/৳/g, "BDT ");
  const trimmed = normalize(value),
    match = exact.get(trimmed);
  if (match) return value.replace(value.trim(), match);
  if (cache.has(value)) return cache.get(value)!;
  let result = value;
  for (const [pattern, bangla] of phrases)
    result = result.replace(pattern, bangla);
  result = result.replace(/[0-9]/g, (c) => "০১২৩৪৫৬৭৮৯"[Number(c)]);
  if (cache.size > 1200) cache.clear();
  cache.set(value, result);
  return result;
}
