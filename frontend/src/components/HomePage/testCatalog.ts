export type CatalogItem = {
  name: string;
  // Both are typed by staff in the test and panel forms, and can be empty.
  arabic_name?: string;
  search_words?: string;
  // Only panels have this: the names of the tests inside them.
  tests?: string[];
};

type KnownTest = {
  name: string;
  ar: string;
  isPanel?: boolean;
  // Everyday words that should also find this test.
  words?: string[];
};

// Common tests with their Arabic names. They are searched until the full list arrives from the
// lab system. After that they only fill in for tests whose own Arabic name is still empty.
const knownTests: KnownTest[] = [
  { name: "CBCD (Automated and Differential)", ar: "تعداد الدم الكامل", isPanel: true, words: ["CBC", "complete blood count", "blood test", "فحص الدم"] },
  { name: "Erytrocyte Sedimentation Rate (ESR)", ar: "سرعة الترسيب" },
  { name: "Blood Film Inspection", ar: "لطاخة الدم" },
  { name: "Bleeding Time", ar: "زمن النزف" },
  { name: "Clotting Time", ar: "زمن التجلّط" },
  { name: "Glucose (FBS)", ar: "سكر الدم", words: ["blood sugar", "فحص السكر"] },
  { name: "HbA1c", ar: "الخضاب السكري", words: ["blood sugar", "diabetes", "سكر الدم", "السكر التراكمي"] },
  { name: "Blood Urea Nitrogen (BUN)", ar: "البولة", words: ["kidney", "الكلى"] },
  { name: "Creatinine", ar: "الكرياتينين", words: ["kidney", "الكلى"] },
  { name: "Electrolyte (Na-K-Cl-CO2)", ar: "الشوارد", isPanel: true },
  { name: "Uric Acid", ar: "حمض اليوريك" },
  { name: "Lipid-Profile (Chol-TG-HDL)", ar: "دهون الدم", isPanel: true, words: ["cholesterol", "fats", "الكولسترول"] },
  { name: "Cholesterol Total", ar: "الكولسترول" },
  { name: "Triglycerides", ar: "الشحوم الثلاثية" },
  { name: "Cholesterol HDL", ar: "الكولسترول الجيد" },
  { name: "Cholesterol LDL", ar: "الكولسترول الضار" },
  { name: "SGOT", ar: "أنزيم الكبد SGOT", words: ["liver"] },
  { name: "SGPT", ar: "أنزيم الكبد SGPT", words: ["liver"] },
  { name: "Gamma GT", ar: "غاما جي تي" },
  { name: "Phosphatase Alk", ar: "الفوسفاتاز القلوية" },
  { name: "Amylase", ar: "الأميلاز" },
  { name: "Lipase", ar: "الليباز" },
  { name: "Calcium", ar: "الكالسيوم" },
  { name: "Magnesium", ar: "المغنيسيوم" },
  { name: "Phosphorus", ar: "الفوسفور" },
  { name: "Vitamin D (25-OH)", ar: "فيتامين د" },
  { name: "Vitamin B12 (Cyanocobalamine)", ar: "فيتامين ب12" },
  { name: "Ferritine", ar: "مخزون الحديد (الفيريتين)" },
  { name: "Thyroid Stimulating Hormone (TSH)", ar: "الهرمون المنبّه للغدة الدرقية", words: ["فحص الغدة"] },
  { name: "FreeT3 (FT3)", ar: "هرمون الغدة الدرقية FT3", words: ["thyroid", "فحص الغدة"] },
  { name: "FreeT4 (FT4)", ar: "هرمون الغدة الدرقية FT4", words: ["thyroid", "فحص الغدة"] },
  { name: "FSH (Follicle Stimulating Hormone)", ar: "الهرمون المنبّه للجريب" },
  { name: "LH (Luteinizing Hormone)", ar: "الهرمون الملوتن" },
  { name: "Prolactin", ar: "البرولاكتين (هرمون الحليب)" },
  { name: "Testosterone Total", ar: "التستوستيرون الكلي" },
  { name: "Testosterone Free", ar: "التستوستيرون الحر" },
  { name: "PSA Total", ar: "مستضد البروستات الكلي", words: ["prostate"] },
  { name: "PSA Free", ar: "مستضد البروستات الحر", words: ["prostate"] },
  { name: "Beta Human Chronic Gonadotropin (BHCG)", ar: "هرمون الحمل", words: ["pregnancy test", "فحص الحمل"] },
  { name: "Pregnancy Test", ar: "فحص الحمل" },
  { name: "Prothrombin Time", ar: "زمن البروثرومبين", isPanel: true },
  { name: "PTT", ar: "زمن الثرومبوبلاستين" },
  { name: "Fibrinogen", ar: "الفيبرينوجين" },
  { name: "CRP", ar: "البروتين التفاعلي" },
  { name: "Anti-Streptolysine (ASO)", ar: "مضاد الستربتوليزين" },
  { name: "R.A. Latex", ar: "العامل الروماتويدي" },
  { name: "Toxoplasma Antibody (IgG)", ar: "التوكسوبلازما IgG" },
  { name: "Toxoplasma Antibody (IgM)", ar: "التوكسوبلازما IgM" },
  { name: "Rubella Antibody IgG", ar: "الحصبة الألمانية IgG" },
  { name: "Rubella Antibody IgM", ar: "الحصبة الألمانية IgM" },
  { name: "CMV IgG Ab (Cytomegalovirus)", ar: "الفيروس المضخّم للخلايا IgG" },
  { name: "CMV IgM Ab (Cytomegalovirus IgM)", ar: "الفيروس المضخّم للخلايا IgM" },
  { name: "Epstein-Barr Virus (EBV) IgG", ar: "فيروس إبشتاين بار IgG" },
  { name: "Epstein-Barr Virus (EBV) IgM", ar: "فيروس إبشتاين بار IgM" },
  { name: "Hepatitis B Surface Antigen (HBs Ag)", ar: "التهاب الكبد B" },
  { name: "Hepatitis C (HCV)", ar: "التهاب الكبد C" },
  { name: "HIV (I+II)", ar: "فيروس نقص المناعة" },
  { name: "VDRL", ar: "فحص الزهري" },
  { name: "Malaria Smear", ar: "لطاخة الملاريا" },
  { name: "PPD Test", ar: "فحص السل الجلدي" },
  { name: "Urine Culture", ar: "زرع البول" },
  { name: "Stool Culture", ar: "زرع البراز" },
  { name: "Pus Culture", ar: "زرع القيح" },
  { name: "Gram Stain", ar: "صبغة غرام" },
  { name: "Antibiotic Sensitivity Test Disk Method", ar: "اختبار الحساسية للمضادات الحيوية", isPanel: true, words: ["antibiogram"] },
  { name: "Urine Analysis", ar: "تحليل البول", isPanel: true, words: ["urine test", "فحص البول"] },
  { name: "Stool Analysis", ar: "تحليل البراز", words: ["stool test", "فحص البراز"] },
  { name: "Stool Occult Blood", ar: "الدم الخفي في البراز" },
  { name: "Calprotectin (Quantitative)", ar: "الكالبروتكتين (كمّي)" },
  { name: "Calprotectin (Qualitative)", ar: "الكالبروتكتين (نوعي)" },
  { name: "H.Pylori in Stool", ar: "جرثومة المعدة في البراز" },
  { name: "Spermogram", ar: "تحليل السائل المنوي", isPanel: true },
  { name: "Sperme Culture", ar: "زرع السائل المنوي" },
];

export const starterCatalog: CatalogItem[] =
  knownTests.map(({ name, isPanel }) => ({ name, ...(isPanel && { tests: [] }) }));

// Ignores spaces, punctuation, Arabic vowel marks, letter variants and "ال", so
// "HBsAg" finds "(HBs Ag)" and "السُكّر" finds "سكر الدم".
export const searchable = (value: string) =>
  value.toLowerCase()
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/(^|\s)ال/g, "$1")
    .replace(/[^\p{L}\p{N}]+/gu, "");

const knownByName = new Map(knownTests.map(test => [searchable(test.name), test]));

const knownTest = (name: string) =>
  knownByName.get(searchable(name)) ?? knownByName.get(searchable(name.replace(/\(.*?\)/g, "")));

export const arabicName = (item: CatalogItem) => item.arabic_name || knownTest(item.name)?.ar;

const searchLabels = (item: CatalogItem) =>
  [item.name, arabicName(item) ?? "", ...(item.search_words ?? "").split(/[,،;\n]/), ...(knownTest(item.name)?.words ?? [])]
    .map(searchable);

export function searchCatalog(catalog: CatalogItem[], query: string) {
  // The closest match has the fewest extra letters: "سكر الدم" before "سكر الدم بعد ساعة".
  const closestLength = (item: CatalogItem) =>
    Math.min(...searchLabels(item).filter(label => label.includes(query)).map(label => label.length));
  const startsWithQuery = (item: CatalogItem) =>
    [item.name, arabicName(item) ?? ""].some(name => searchable(name).startsWith(query));
  return catalog
    .filter(item => searchLabels(item).some(label => label.includes(query)))
    .sort((a, b) =>
      Number(startsWithQuery(b)) - Number(startsWithQuery(a))
      || Number(!a.tests) - Number(!b.tests)
      || closestLength(a) - closestLength(b)
      || a.name.localeCompare(b.name));
}

export async function fetchCatalog(signal: AbortSignal): Promise<CatalogItem[]> {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/public/lab_catalog`, { signal });
  if (!response.ok) throw new Error(`Could not load the test list (${response.status})`);
  const { tests, panels } = await response.json() as { tests: CatalogItem[]; panels: CatalogItem[] };
  return [...panels, ...tests];
}
