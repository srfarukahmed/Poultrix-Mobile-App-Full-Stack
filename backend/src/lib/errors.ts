export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const reject = (
  message: string,
  status = 422,
  code = "VALIDATION",
): never => {
  throw new HttpError(status, code, message);
};
export function assert(
  condition: unknown,
  message: string,
  status = 422,
): asserts condition {
  if (!condition)
    reject(message, status, status === 403 ? "FORBIDDEN" : "VALIDATION");
}
export function safeKeys(value: unknown): void {
  if (Array.isArray(value)) {
    for (const x of value) safeKeys(x);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (
        k.startsWith("$") ||
        k.includes(".") ||
        ["__proto__", "constructor", "prototype"].includes(k) ||
        /password|token|secret/i.test(k)
      )
        reject(
          "Sensitive or unsafe fields are not accepted in workspace commands.",
        );
      safeKeys(v);
    }
  }
}
export const clean = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export function stable(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.entries(v)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => JSON.stringify(k) + ":" + stable(x))
        .join(",") +
      "}"
    );
  return JSON.stringify(v) ?? "null";
}
