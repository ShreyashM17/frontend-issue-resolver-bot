const SENSITIVE_KEY = /(?:token|secret|password|authorization|cookie|api[-_]?key)/i;
const TOKEN_PATTERN = /\b(?:xox[a-z]-|xapp-|gh[pousr]_)[A-Za-z0-9_-]+\b/g;
export const REDACTED = "[REDACTED]";

export function redactSecrets(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === "string") return value.replace(TOKEN_PATTERN, REDACTED);
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return "[CIRCULAR]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, seen));
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactSecrets(item, seen);
  }
  return output;
}
