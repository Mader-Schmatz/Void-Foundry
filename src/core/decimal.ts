import Decimal from "break_eternity.js";

export { Decimal };
export type DecimalSource = Decimal | number | string;

export const D = (value: DecimalSource): Decimal => new Decimal(value);
