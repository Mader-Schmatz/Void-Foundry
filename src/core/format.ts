import { D, type DecimalSource } from "./decimal";

export type NumberFormat = "short" | "scientific";

const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

function fixed(value: number, digits: number): string {
  return value.toFixed(digits).replace(".", ",");
}

/** Formats a number for German UI: "1,23 Qa" (short) or "1,23e45" (scientific). */
export function formatNumber(source: DecimalSource, mode: NumberFormat = "short"): string {
  const value = D(source);
  if (value.lt(0)) return "-" + formatNumber(value.neg(), mode);
  if (value.lt(1000)) {
    const n = value.toNumber();
    return Number.isInteger(n) ? String(n) : fixed(Math.floor(n * 10) / 10, n < 100 ? 1 : 0);
  }
  const exponent = Math.floor(value.log10().toNumber());
  const group = Math.floor(exponent / 3);
  if (mode === "short" && group < SUFFIXES.length) {
    const scaled = value.div(D(10).pow(group * 3)).toNumber();
    return `${fixed(Math.floor(scaled * 100) / 100, 2)} ${SUFFIXES[group]}`;
  }
  const mantissa = value.div(D(10).pow(exponent)).toNumber();
  return `${fixed(Math.floor(mantissa * 100) / 100, 2)}e${exponent}`;
}
