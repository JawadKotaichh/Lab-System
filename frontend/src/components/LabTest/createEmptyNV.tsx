import type { NV, NVType, upper_and_lower_bound_only } from "../types";

// The limit is not written in the normal value box until the user ticks it.
const createEmptyNormalValues = (t: NVType): NV => {
  switch (t) {
    case "upper_and_lower_bound_only":
      return { description: "", show_limit: false, lower_bound_value: 0, upper_bound_value: 0 };
    case "upper_bound_only":
      return { description: "", show_limit: false, upper_bound_value: 0 };
    case "lower_bound_only":
      return { description: "", show_limit: false, lower_bound_value: 0 };
    case "positive_or_negative":
      return { description: "", show_limit: false, normal_value: "" };
    case "titer_below":
      return { description: "", show_limit: false, titer_limit: 40 };
    case "description_only": {
      return {
        description: "",
      };
    }
    case "normal_value_by_gender": {
      const inner: upper_and_lower_bound_only = {
        description: "",
        show_limit: false,
        lower_bound_value: 0,
        upper_bound_value: 0,
      };
      return {
        description: "",
        male_normal_value_type: { ...inner },
        female_normal_value_type: { ...inner },
      };
    }
  }
};
export default createEmptyNormalValues;
