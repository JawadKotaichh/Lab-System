const fmt = (v: unknown) =>
  v === undefined || v === null || v === "" || Number.isNaN(v) ? "—" : String(v);

// The part written from the limits, such as "< 10".
export const limitText = (nv: object): string => {
  const rec = nv as Record<string, unknown>;
  if ("titer_limit" in rec) return `<1/${fmt(rec.titer_limit)}`;
  if ("normal_value" in rec) return fmt(rec.normal_value);
  if ("lower_bound_value" in rec && "upper_bound_value" in rec)
    return `${fmt(rec.lower_bound_value)} - ${fmt(rec.upper_bound_value)}`;
  if ("lower_bound_value" in rec) return `> ${fmt(rec.lower_bound_value)}`;
  if ("upper_bound_value" in rec) return `< ${fmt(rec.upper_bound_value)}`;
  return "";
};

export default function renderNormalValue(nv: unknown): string {
  if (typeof nv !== "object" || nv === null) return "—";
  const rec = nv as Record<string, unknown>;
  const description = String(rec.description ?? "").trim();

  if ("male_normal_value_type" in rec && "female_normal_value_type" in rec) {
    const male = renderNormalValue(rec.male_normal_value_type);
    const female = renderNormalValue(rec.female_normal_value_type);
    if (!male && !female) return description;
    const head = description ? description + " | " : "";
    return `${head}M: ${male || "—"} | F: ${female || "—"}`;
  }

  const limit = rec.show_limit === false ? "" : limitText(rec);
  return [description, limit].filter(Boolean).join(" ");
}
