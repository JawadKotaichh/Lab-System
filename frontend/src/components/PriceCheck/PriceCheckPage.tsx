import { useEffect, useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { getApiErrorMessage } from "../../api";
import ActionButton from "../ActionButton";
import { moneyError } from "../FormValidation";
import { invoiceNet, invoicePanelPrice, invoiceTestPrice } from "../Invoice/invoicePricing";
import type { insuranceCompanyParams, labPanel, labTest, updateInvoiceData } from "../types";
import { fetchAllInsuranceCompanies, fetchLabPanelsPaginated, fetchLabTestTypePaginated } from "../utils";

type Item = { kind: "panel"; panel: labPanel } | { kind: "test"; test: labTest };
type Found = { query: string; items: Item[]; more: boolean };

const MAX_SHOWN = 24;
const fieldStyle = "w-full rounded border border-gray-300 bg-white px-3 py-2 focus:outline-blue-400";
const labelStyle = "mb-2 block text-sm font-medium text-gray-700";

const itemName = (item: Item) => item.kind === "panel" ? item.panel.panel_name : item.test.name;
const itemKey = (item: Item) => item.kind === "panel" ? `panel-${item.panel.id}` : `test-${item.test.lab_test_id}`;
const testsIn = (item: Item) => item.kind === "panel" ? item.panel.lab_tests : [item.test];

async function search(query: string, signal: AbortSignal): Promise<Found> {
  // The panel search reads its text as a pattern, so signs such as "(" must be escaped.
  const panelName = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [panels, tests] = await Promise.all([
    fetchLabPanelsPaginated(1, 100, { panel_name: panelName }, signal),
    fetchLabTestTypePaginated(1, 100, { name: query }, signal),
  ]);
  const text = query.toLowerCase();
  // Exact names come first, then names that start with the text, then the rest.
  const rank = (item: Item) => {
    const name = itemName(item).toLowerCase();
    return name === text ? 0 : name.startsWith(text) ? 1 : 2;
  };
  const items: Item[] = [
    ...panels.lab_panels.map(panel => ({ kind: "panel" as const, panel })),
    ...tests.lab_tests.map(test => ({ kind: "test" as const, test })),
  ];
  items.sort((a, b) => rank(a) - rank(b) || itemName(a).localeCompare(itemName(b)));
  return { query, items, more: panels.total_pages > 1 || tests.total_pages > 1 };
}

// Prices a list of tests and panels for a patient. Nothing on this page is saved.
export default function PriceCheckPage() {
  const id = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [companies, setCompanies] = useState<insuranceCompanyParams[] | null>(null);
  const [companiesError, setCompaniesError] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [searchError, setSearchError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [addError, setAddError] = useState("");
  const [discount, setDiscount] = useState("");
  // Prices typed by hand, by item. Any other item keeps its calculated price.
  const [prices, setPrices] = useState<Record<string, string>>({});
  const query = text.trim();

  useEffect(() => {
    let cancelled = false;
    setCompaniesError("");
    fetchAllInsuranceCompanies()
      .then(list => { if (!cancelled) setCompanies(list.sort((a, b) => a.insurance_company_name.localeCompare(b.insurance_company_name))); })
      .catch(error => { if (!cancelled) setCompaniesError(getApiErrorMessage(error, "Could not load insurance companies")); });
    return () => { cancelled = true; };
  }, [attempt]);

  useEffect(() => {
    setSearchError("");
    if (!query) { setFound(null); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      search(query, controller.signal)
        .then(result => { if (!controller.signal.aborted) setFound(result); })
        .catch(error => { if (!controller.signal.aborted) setSearchError(getApiErrorMessage(error, "Could not search tests and panels")); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, attempt]);

  const company = companies?.find(option => option.insurance_company_id === companyId);
  const invoice: updateInvoiceData = {
    list_of_tests: items.flatMap(item => item.kind === "test" ? [item.test] : []),
    list_of_lab_panels: items.flatMap(item => item.kind === "panel" ? [item.panel] : []),
    patient_insurance_company_rate: company?.rate,
    list_of_lab_tests_ids_changed: items.flatMap(item => item.kind === "test" && itemKey(item) in prices
      ? [{ lab_test_id: item.test.lab_test_id, new_price: Number(prices[itemKey(item)]) }] : []),
    list_of_lab_panels_ids_changed: items.flatMap(item => item.kind === "panel" && itemKey(item) in prices
      ? [{ panel_id: item.panel.id, new_price: Number(prices[itemKey(item)]) }] : []),
  };
  const itemPrice = (item: Item) => item.kind === "panel" ? invoicePanelPrice(invoice, item.panel) : invoiceTestPrice(invoice, item.test);
  const priceError = (item: Item) => itemKey(item) in prices ? moneyError(prices[itemKey(item)], `${itemName(item)} price`) : null;
  const hasPriceError = items.some(priceError);
  const subtotal = invoiceNet(invoice);
  const discountError = !discount.trim() ? null : moneyError(discount, "Discount")
    ?? (company && items.length && !hasPriceError && Number(discount) > subtotal ? "The discount can't be more than the subtotal." : null);
  const total = invoiceNet({ ...invoice, adjustment_minor: items.length ? -Number(discount) : 0 });
  const currencySign = company?.currency === "USD" ? "$" : company?.currency;
  const format = (value: number) => !company || hasPriceError ? "—"
    : `${value.toLocaleString("en-US", { minimumFractionDigits: company.currency === "USD" ? 2 : 0, maximumFractionDigits: 3 })} ${currencySign}`;

  // Same rule as Edit Visit: a test is never charged twice.
  const add = (item: Item) => {
    const included = new Set(items.flatMap(testsIn).map(test => test.lab_test_id));
    const repeated = testsIn(item).filter(test => included.has(test.lab_test_id));
    if (item.kind === "panel" && !item.panel.lab_tests.length) {
      setAddError(`${itemName(item)} has no tests in it.`);
    } else if (repeated.length) {
      setAddError(item.kind === "test"
        ? `${itemName(item)} is already part of a panel in the list.`
        : `${itemName(item)} includes tests already in the list: ${repeated.map(test => test.name).join(", ")}. Remove them first, then add the panel.`);
    } else {
      setItems(previous => [...previous, item]);
      setAddError("");
      setText("");
    }
    searchRef.current?.focus();
  };
  const resetPrice = (item: Item) => setPrices(previous => {
    const next = { ...previous };
    delete next[itemKey(item)];
    return next;
  });
  const remove = (item: Item) => {
    setItems(previous => previous.filter(other => itemKey(other) !== itemKey(item)));
    resetPrice(item);
    setAddError("");
  };
  // Typed prices belong to the company they were typed for, and the discount to its currency.
  const chooseCompany = (value: string) => {
    const next = companies?.find(option => option.insurance_company_id === value);
    if (company && next?.currency !== company.currency) setDiscount("");
    setCompanyId(value);
    setPrices({});
  };
  const clear = () => {
    setItems([]); setPrices({}); setCompanyId(""); setDiscount(""); setText(""); setAddError("");
  };

  const searching = Boolean(query) && !searchError && found?.query !== query;
  const added = new Set(items.map(itemKey));
  const available = (found?.items ?? []).filter(item => !added.has(itemKey(item)));
  const loadError = companiesError || searchError;

  return <div className="mx-auto max-w-5xl p-4 sm:p-8">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Price Check</h1>
        <p className="mt-1 text-gray-600">Nothing here is saved.</p>
      </div>
      <ActionButton variant="secondary" onClick={clear}>Clear all</ActionButton>
    </div>

    {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-red-50 p-3 text-red-700">
      <span>{loadError}</span>
      <button type="button" className="cursor-pointer underline" onClick={() => setAttempt(value => value + 1)}>Try again</button>
    </div>}

    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <label htmlFor={`${id}-company`} className={labelStyle}>Insurance company</label>
        <select id={`${id}-company`} className={fieldStyle} value={companyId} onChange={event => chooseCompany(event.target.value)}>
          <option value="">{companies || companiesError ? "Select insurance company" : "Loading…"}</option>
          {companies?.map(option => <option key={option.insurance_company_id} value={option.insurance_company_id}>{option.insurance_company_name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-search`} className={labelStyle}>Add a test or panel</label>
        <input id={`${id}-search`} ref={searchRef} type="search" autoComplete="off" placeholder="Search tests and panels" className={fieldStyle}
          value={text} onChange={event => { setText(event.target.value); setAddError(""); }} />
      </div>
    </div>

    {(query || addError) && <div className="mt-4" aria-busy={searching}>
      <ul aria-label="Tests and panels to add" className="flex flex-wrap gap-2">
        {available.slice(0, MAX_SHOWN).map(item => <li key={itemKey(item)} className="max-w-full">
          <button type="button" onClick={() => add(item)}
            className="inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-left text-sm font-medium text-blue-700 transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{itemName(item)}</span>
            {item.kind === "panel" && <PanelTag />}
          </button>
        </li>)}
      </ul>
      <p role="status" className="mt-2 min-h-5 text-sm text-gray-600">
        {searching ? "Searching…"
          : searchError ? ""
          : query && !found?.items.length ? `No test or panel found for "${query}".`
          : query && !available.length ? "Already in the list."
          : available.length > MAX_SHOWN || found?.more ? "Type more of the name to see fewer results."
          : ""}
      </p>
      {addError && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-red-700">{addError}</p>}
    </div>}

    <table className="mt-6 w-full border bg-white shadow-sm">
      <thead className="bg-gray-100"><tr>
        <th className="px-4 py-3 text-left">Test or panel</th>
        <th className="px-4 py-3 text-right">Price</th>
        <th className="w-16 px-2 py-3"><span className="sr-only">Remove</span></th>
      </tr></thead>
      <tbody>
        {items.map(item => <tr key={itemKey(item)} className="border-t">
          <td className="break-words px-4 py-2">
            <span className="mr-2">{itemName(item)}</span>
            {item.kind === "panel" && <PanelTag />}
          </td>
          <td className="px-2 py-2 text-right sm:px-4">
            {!company ? "—" : <>
              <span className="inline-flex items-center gap-2">
                <input type="number" min="0" step="any" inputMode="decimal" aria-label={`${itemName(item)} price`}
                  value={prices[itemKey(item)] ?? String(Number(itemPrice(item).toFixed(3)))}
                  onChange={event => setPrices(previous => ({ ...previous, [itemKey(item)]: event.target.value }))}
                  aria-invalid={Boolean(priceError(item))} aria-describedby={priceError(item) ? `${id}-${itemKey(item)}-error` : undefined}
                  className="w-24 rounded border border-gray-300 px-2 py-2 text-right focus:outline-blue-400 sm:w-32" />
                <span>{currencySign}</span>
              </span>
              {itemKey(item) in prices && <button type="button" onClick={() => resetPrice(item)} aria-label={`Reset ${itemName(item)} price`}
                className="ml-auto mt-1 block cursor-pointer text-sm text-blue-700">Reset price</button>}
              {priceError(item) && <p id={`${id}-${itemKey(item)}-error`} role="alert" className="mt-1 text-sm text-red-700">{priceError(item)}</p>}
            </>}
          </td>
          <td className="px-2 py-2 text-center">
            <ActionButton variant="remove" icon={X} aria-label={`Remove ${itemName(item)}`} onClick={() => remove(item)} />
          </td>
        </tr>)}
        {!items.length && <tr><td colSpan={3} className="px-4 py-6 text-center text-gray-500">No tests added yet.</td></tr>}
      </tbody>
    </table>

    <div className="mt-6 ml-auto w-full max-w-sm">
      {!company && items.length > 0 && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-amber-800">Select the insurance company to see the prices.</p>}
      <div className="flex items-center justify-between gap-4 py-2"><span>Subtotal</span><span>{format(subtotal)}</span></div>
      <div className="flex items-center justify-between gap-4 py-2">
        <label htmlFor={`${id}-discount`}>Discount</label>
        <input id={`${id}-discount`} type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={discount} onChange={event => setDiscount(event.target.value)}
          aria-invalid={Boolean(discountError)} aria-describedby={discountError ? `${id}-discount-error` : undefined}
          className="w-32 rounded border border-gray-300 px-2 py-2 text-right focus:outline-blue-400" />
      </div>
      {discountError && <p id={`${id}-discount-error`} role="alert" className="text-right text-sm text-red-700">{discountError}</p>}
      <div className="mt-2 flex items-center justify-between gap-4 border-t border-gray-300 pt-3 text-xl font-semibold">
        <span>Total</span><span aria-live="polite">{discountError ? "—" : format(total)}</span>
      </div>
    </div>
  </div>;
}

function PanelTag() {
  return <span className="shrink-0 rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">Panel</span>;
}
