import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { logger } from "../src/common/logger";

const errorSpy = spyOn(console, "error").mockImplementation(() => {});

function lastLine(): string {
  const calls = errorSpy.mock.calls;
  return String(calls[calls.length - 1]?.[0] ?? "");
}

function lastMeta(): Record<string, any> {
  const line = lastLine();
  return JSON.parse(line.slice(line.indexOf("{")));
}

afterEach(() => errorSpy.mockClear());

describe("logger", () => {
  it("keeps the message and stack of Error values in meta", () => {
    logger.error("Failed to start", { error: new Error("boom") });

    const { error } = lastMeta();
    expect(error.name).toBe("Error");
    expect(error.message).toBe("boom");
    expect(error.stack).toContain("boom");
  });

  it("serializes error causes and custom fields", () => {
    const err = Object.assign(new Error("outer", { cause: new TypeError("inner") }), {
      code: "E_CONN",
    });
    logger.error("Nested", { error: err });

    const { error } = lastMeta();
    expect(error.code).toBe("E_CONN");
    expect(error.cause.name).toBe("TypeError");
    expect(error.cause.message).toBe("inner");
  });

  it("still logs when meta cannot be serialized", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    logger.error("Circular", { circular });

    expect(lastLine()).toContain("Circular");
    expect(lastLine()).toContain("[unserializable meta]");
  });
});
