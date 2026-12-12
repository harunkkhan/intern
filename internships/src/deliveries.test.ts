import { describe, expect, test } from "bun:test";
import { isAlertable } from "./deliveries.ts";

const oct = new Date("2026-10-13T00:00:00Z");
const dec = new Date("2026-12-10T00:00:00Z");

describe("isAlertable", () => {
  test("a fresh insert is news whatever its date", () => {
    expect(isAlertable(true, null, null)).toBe(true);
    expect(isAlertable(true, null, oct)).toBe(true);
  });

  test("an existing listing whose posted date moved forward is news", () => {
    expect(isAlertable(false, oct, dec)).toBe(true);
    expect(isAlertable(false, null, dec)).toBe(true);
  });

  test("an existing listing with an unchanged, older or cleared date is not", () => {
    expect(isAlertable(false, dec, dec)).toBe(false);
    expect(isAlertable(false, dec, oct)).toBe(false);
    expect(isAlertable(false, dec, null)).toBe(false);
    expect(isAlertable(false, null, null)).toBe(false);
  });
});
