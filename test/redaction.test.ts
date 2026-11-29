import { describe, expect, it } from "vitest";
import { REDACTED, redactSecrets } from "../src/logging/redaction.js";

describe("redactSecrets", () => {
  it("redacts sensitive keys recursively without changing the input", () => {
    const input = {
      message: "safe",
      authorization: "Bearer private",
      nested: { apiKey: "private", count: 2 },
    };
    expect(redactSecrets(input)).toEqual({
      message: "safe",
      authorization: REDACTED,
      nested: { apiKey: REDACTED, count: 2 },
    });
    expect(input.authorization).toBe("Bearer private");
  });

  it("redacts known token formats embedded in strings", () => {
    expect(redactSecrets("received xoxb-123456-secret and ghp_abcdef123456"))
      .toBe(`received ${REDACTED} and ${REDACTED}`);
  });

  it("handles circular structures", () => {
    const input: Record<string, unknown> = {};
    input.self = input;
    expect(redactSecrets(input)).toEqual({ self: "[CIRCULAR]" });
  });
});
