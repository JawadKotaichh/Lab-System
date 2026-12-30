import type { patientPanelResult, patientTestResult } from "../types";

type CategoryItem =
  | { type: "standalone"; test: patientTestResult }
  | { type: "panel"; panel: patientPanelResult };

type GroupedCategory = {
  category: string;
  items: CategoryItem[];
};

type Place = { order?: number | null; name: string };

// Staff set the PDF order in the category, test and panel forms. Lower numbers come first.
// Those without a number come last, from A to Z, ignoring spaces and punctuation.
const letters = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

const comparePlaces = (a: Place, b: Place) => {
  const first = a.order ?? Infinity;
  const second = b.order ?? Infinity;
  return first === second ? letters(a.name).localeCompare(letters(b.name)) : first - second;
};

const itemPlace = (item: CategoryItem): Place =>
  item.type === "standalone"
    ? { order: item.test.pdf_order, name: item.test.lab_test_type.name }
    : { order: item.panel.pdf_order, name: item.panel.lab_panel_name };

export default function groupByCategory(
  list_of_standalone_test_results: patientTestResult[],
  list_of_panel_results: patientPanelResult[],
): GroupedCategory[] {
  const groups = new Map<string, GroupedCategory & { order?: number | null }>();

  const add = (category: string, order: number | null | undefined, item: CategoryItem) => {
    const group = groups.get(category) ?? { category, order, items: [] };
    group.items.push(item);
    groups.set(category, group);
  };

  for (const test of list_of_standalone_test_results) {
    add(test.lab_test_type.lab_test_category_name!, test.pdf_category_order, { type: "standalone", test });
  }
  for (const panel of list_of_panel_results) {
    add(panel.lab_panel_category_name!, panel.pdf_category_order, { type: "panel", panel });
  }

  return [...groups.values()]
    .sort((a, b) => comparePlaces({ order: a.order, name: a.category }, { order: b.order, name: b.category }))
    .map(({ category, items }) => ({
      category,
      items: items.sort((a, b) => comparePlaces(itemPlace(a), itemPlace(b))),
    }));
}
