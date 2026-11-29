import type { Language } from "../../domain/types";
import { localizedDigits } from "../i18n/translation";

/** Location timezone controls the clock; language controls digits and period labels. */
export function formatClock(
  timestamp: number,
  timeZone: string,
  language: Language,
): string {
  const options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  };
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone,
    }).formatToParts(timestamp);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", options).formatToParts(timestamp);
  }
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";
  const period = get("dayPeriod").toUpperCase();
  return `${localizedDigits(`${get("hour")}:${get("minute")}:${get("second")}`, language)} ${period}`;
}
