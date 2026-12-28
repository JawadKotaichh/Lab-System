import {
  isByGender,
  isLowerOnly,
  isPosNeg,
  isTiter,
  isUAndL,
  isUpperOnly,
} from "../LabTest/guessNormalValueType";
import type { NV } from "../types";

const normText = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

// The lowest and highest value a result can mean. "Open" means the end itself is not included.
type Span = { low: number; high: number; lowOpen?: boolean; highOpen?: boolean };

// Read "5", "10,5", "<0.5", ">= 90" or "2-4". Anything else, such as "5 pending", is not a number.
const parseResult = (value: string | number, unit?: string): Span | null => {
  let text = normText(value);
  const ownUnit = normText(unit);
  if (ownUnit && text.endsWith(ownUnit)) text = text.slice(0, -ownUnit.length).trim();
  text = text.replace(/(\d),(?=\d)/g, "$1.");

  const range = text.match(/^(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)(?:\s*.*)?$/);
  if (range) return { low: Number(range[1]), high: Number(range[2]) };

  const single = text.match(/^(<=|>=|<|>|≤|≥)?\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/);
  if (!single) return null;
  const number = Number(single[2]);
  const sign = single[1];
  if (!sign) return { low: number, high: number };
  const open = sign === "<" || sign === ">";
  if (sign === ">" || sign === ">=" || sign === "≥") return { low: number, high: Infinity, lowOpen: open };
  // A measured amount is never below zero, so "<0.5" is inside a normal range of 0 - 5.
  return { low: number > 0 ? 0 : -Infinity, high: number, highOpen: open };
};

// A titer is the dilution of the sample. 1/80 is a higher result than 1/40, so the numbers under the 1 are compared.
const isTiterBelow = (value: string | number, limit: number, unit?: string): boolean => {
  let text = normText(value);
  const ownUnit = normText(unit);
  if (ownUnit && text.endsWith(ownUnit)) text = text.slice(0, -ownUnit.length).trim();
  const match = text.match(/^(<=|<|≤)?\s*1\s*[/:]\s*(\d+)$/);
  if (!match) return false;
  const titer = Number(match[2]);
  return titer > 0 && (titer < limit || (match[1] === "<" && titer === limit));
};

const normalizeGender = (g: string) => {
  const x = normText(g);
  if (x === "male") return "male";
  if (x === "female") return "female";
  return null;
};

function analyseNonGender(nv: NV, result: string | number, unit?: string): boolean {
  if (isUAndL(nv) || isUpperOnly(nv) || isLowerOnly(nv)) {
    const span = parseResult(result, unit);
    if (!span) return false;
    if (isUAndL(nv)) return span.low >= nv.lower_bound_value && span.high <= nv.upper_bound_value;
    if (isUpperOnly(nv)) {
      return span.high < nv.upper_bound_value || (!!span.highOpen && span.high === nv.upper_bound_value);
    }
    return span.low > nv.lower_bound_value || (!!span.lowOpen && span.low === nv.lower_bound_value);
  }

  if (isTiter(nv)) return isTiterBelow(result, nv.titer_limit, unit);

  if (isPosNeg(nv)) {
    const expected = normText(nv.normal_value);
    return expected !== "" && normText(result).split(/[^a-z]/)[0] === expected;
  }

  return normText(nv.description) === normText(result);
}

export default function AnalyseResult(
  nv: NV,
  result: string | number,
  gender: string,
  unit?: string,
): boolean {
  if (isByGender(nv)) {
    const g = normalizeGender(gender);
    if (!g) return false;
    const picked =
      g === "male" ? nv.male_normal_value_type : nv.female_normal_value_type;
    return analyseNonGender(picked as unknown as NV, result, unit);
  }

  return analyseNonGender(nv, result, unit);
}
