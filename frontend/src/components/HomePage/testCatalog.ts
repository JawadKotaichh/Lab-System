export type CatalogItem = {
  name: string;
  // Both are typed by staff in the test and panel forms, and can be empty.
  arabic_name?: string;
  search_words?: string;
  // Only panels have this: the names of the tests inside them.
  tests?: string[];
};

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

const searchLabels = (item: CatalogItem) =>
  [item.name, item.arabic_name ?? "", ...(item.search_words ?? "").split(/[,،;\n]/)].map(searchable);

export function searchCatalog(catalog: CatalogItem[], query: string) {
  // The closest match has the fewest extra letters: "سكر الدم" before "سكر الدم بعد ساعة".
  const closestLength = (item: CatalogItem) =>
    Math.min(...searchLabels(item).filter(label => label.includes(query)).map(label => label.length));
  const startsWithQuery = (item: CatalogItem) =>
    [item.name, item.arabic_name ?? ""].some(name => searchable(name).startsWith(query));
  return catalog
    .filter(item => searchLabels(item).some(label => label.includes(query)))
    .sort((a, b) =>
      Number(startsWithQuery(b)) - Number(startsWithQuery(a))
      || Number(!a.tests) - Number(!b.tests)
      || closestLength(a) - closestLength(b)
      || a.name.localeCompare(b.name));
}

async function readCatalog(url: string, signal: AbortSignal): Promise<CatalogItem[]> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load the test list (${response.status})`);
  const { tests, panels } = await response.json() as { tests: CatalogItem[]; panels: CatalogItem[] };
  return [...panels, ...tests];
}

export const fetchCatalog = (signal: AbortSignal) =>
  readCatalog(`${import.meta.env.VITE_API_BASE_URL}/public/lab_catalog`, signal);

// A copy of the list, saved by prerender.mjs when the site is built. The backend can take
// a while to wake up, so the search uses this copy until the fresh list arrives.
export const fetchSavedCatalog = (signal: AbortSignal) => readCatalog("/lab_catalog.json", signal);
