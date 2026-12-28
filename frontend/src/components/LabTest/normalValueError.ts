import type { NV } from "../types";
import { isByGender, isTiter } from "./guessNormalValueType";

const normalValueError = (nv: NV, label: string): string | null => {
  if (isByGender(nv)) {
    return normalValueError(nv.male_normal_value_type, `${label} (male)`)
      ?? normalValueError(nv.female_normal_value_type, `${label} (female)`);
  }
  if (isTiter(nv)) {
    return Number.isInteger(nv.titer_limit) && nv.titer_limit > 0 ? null : `${label}: enter a dilution like 1/40.`;
  }
  const lower = "lower_bound_value" in nv ? nv.lower_bound_value : null;
  const upper = "upper_bound_value" in nv ? nv.upper_bound_value : null;
  if (lower !== null && !Number.isFinite(lower)) return `${label}: enter a number for the lower bound.`;
  if (upper !== null && !Number.isFinite(upper)) return `${label}: enter a number for the upper bound.`;
  if (lower !== null && upper !== null && lower > upper) {
    return `${label}: the lower bound cannot be above the upper bound.`;
  }
  return null;
};

export default normalValueError;
