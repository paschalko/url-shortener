import { describe, expect, it } from "vitest";
import { parseUrlInput } from "./url";

// The form should be forgiving about how people paste links, and strict about
// things that aren't links at all.
describe("parseUrlInput", () => {
  it.each([
    ["https://example.com/a?b=c#d", "https://example.com/a?b=c#d"],
    ["  example.com/page ", "https://example.com/page"],
    ["http://intranet/wiki", "http://intranet/wiki"],
    ["example.com:8080", "https://example.com:8080/"],
  ])("accepts %s", (input, expected) => expect(parseUrlInput(input)).toBe(expected));

  it.each(["", "hello", "two words.com", "ftp://example.com", "javascript:alert(1)", "me@example.com"])(
    "rejects %s",
    (input) => expect(parseUrlInput(input)).toBeNull(),
  );
});
