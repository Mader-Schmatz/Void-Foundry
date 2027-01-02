import { describe, expect, it } from "vitest";
import { D, formatNumber } from "../src/core";

describe("formatNumber", () => {
  it("formats small numbers", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(42)).toBe("42");
    expect(formatNumber(12.34)).toBe("12,3");
  });
  it("uses short suffixes with German decimals", () => {
    expect(formatNumber(1234)).toBe("1,23 K");
    expect(formatNumber(D("1.23e15"))).toBe("1,23 Qa");
  });
  it("switches to scientific beyond the suffix table or on request", () => {
    expect(formatNumber(D("1.23e45"))).toBe("1,23e45");
    expect(formatNumber(1234, "scientific")).toBe("1,23e3");
  });
});
