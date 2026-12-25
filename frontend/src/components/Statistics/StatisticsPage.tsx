import { useEffect, useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../../api";
import ActionButton from "../ActionButton";
import { dateError } from "../FormValidation";
import { localToday } from "../utils";
import { BarList, ColumnChart } from "./Charts";
import {
  count, currenciesIn, currencyName, customDates, datesFor, dayAndYear, fetchOpenStatistics, fetchPeriodStatistics,
  money, monthAndYear, monthName, range, shortDay, shortMonth,
  type Amounts, type Dates, type OpenStatistics, type OpenVisit, type OwedRow, type PeriodName, type PeriodStatistics,
} from "./statistics";

type Group = "waiting" | "ready" | "unpaid";

const FIRST_SHOWN = 5;
const TOP_ITEMS = 10;
const periodNames: [PeriodName, string][] = [
  ["today", "Today"], ["month", "This month"], ["lastMonth", "Last month"], ["year", "This year"], ["custom", "Choose dates"],
];
const dateStyle = "min-h-10 rounded border border-gray-300 bg-white px-3 py-2 focus:outline-blue-400";
const cellStyle = "whitespace-nowrap px-4 py-2.5 text-right tabular-nums";

function useLoaded<T>(load: (signal: AbortSignal) => Promise<T>, key: string, failed: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    load(controller.signal)
      .then(loaded => { if (!controller.signal.aborted) setData(loaded); })
      .catch(problem => {
        if (controller.signal.aborted) return;
        // Old numbers must not stay under the newly chosen dates.
        setData(null);
        setError(getApiErrorMessage(problem, failed));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
    // "key" stands for everything "load" uses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return { data, error, loading, retry: () => setAttempt(value => value + 1) };
}

function Section({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return <section aria-labelledby={id} className="mt-10 flow-root">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div>
        <h2 id={id} className="text-xl font-semibold">{title}</h2>
        {note && <p className="text-sm text-gray-600">{note}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>;
}

function Choices<T extends string>({ label, options, value, onChange }: {
  label: string; options: [T, string][]; value: T; onChange: (value: T) => void;
}) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {options.map(([option, text]) => <ActionButton key={option} variant={option === value ? "primary" : "secondary"}
      aria-pressed={option === value} onClick={() => onChange(option)}>{text}</ActionButton>)}
  </div>;
}

function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 p-3 text-red-700">
    <span>{message}</span>
    <button type="button" className="cursor-pointer underline" onClick={onRetry}>Try again</button>
  </div>;
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-gray-600">{children}</p>;

function describeVisit(group: Group, visit: OpenVisit) {
  if (group === "waiting") return `${visit.missing_results} of ${visit.total_results} results missing`;
  if (group === "ready") return visit.total_results === 1 ? "1 result entered" : `All ${visit.total_results} results entered`;
  return `${money(visit.unpaid, visit.currency, true)} left`;
}

function ToDo({ data }: { data: OpenStatistics }) {
  const groups: [Group, string][] = [
    ["waiting", data.waiting.count === 1 ? "visit waiting for results" : "visits waiting for results"],
    ["ready", data.ready.count === 1 ? "visit ready but not posted" : "visits ready but not posted"],
    // Visits in the last two months still have time to be paid.
    ["unpaid", `${data.unpaid.count === 1 ? "visit" : "visits"} from ${monthName(data.owed_months[2])} or before not fully paid`],
  ];
  const [chosen, setChosen] = useState<Group>("waiting");
  const [showAll, setShowAll] = useState(false);
  const { count: total, visits } = data[chosen];
  const shown = showAll ? visits : visits.slice(0, FIRST_SHOWN);

  return <Section title="To do now" note="Always up to date, whatever dates you choose below.">
    <div className="grid gap-3 md:grid-cols-3">
      {groups.map(([group, label]) => <button key={group} type="button" aria-pressed={group === chosen}
        onClick={() => { setChosen(group); setShowAll(false); }}
        className={`flex cursor-pointer items-baseline gap-3 rounded-lg border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:block ${group === chosen ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-gray-200 bg-white hover:bg-gray-50"}`}>
        <span className="block min-w-8 text-3xl font-semibold tabular-nums">{count(data[group].count)}</span>
        <span className="block">{label}</span>
      </button>)}
    </div>
    <div className="mt-3">
      {total === 0 ? <Empty>Nothing to do here.</Empty> : <ul className="divide-y divide-gray-200 border border-gray-200">
        {shown.map(visit => <li key={visit.visit_id}>
          <Link to={`/visits/${visit.visit_id}`} className="grid grid-cols-[1fr_auto] gap-x-4 px-4 py-2.5 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600 sm:grid-cols-3">
            <span dir="auto" className="min-w-0 break-words font-medium text-blue-700 sm:text-left">{visit.patient_name}</span>
            <span className="text-right text-gray-600 sm:text-center">{dayAndYear(visit.visit_date)}</span>
            <span className="col-span-2 sm:col-span-1 sm:text-right">{describeVisit(chosen, visit)}</span>
          </Link>
        </li>)}
      </ul>}
      {total > FIRST_SHOWN && <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
        <span>Oldest first. {count(shown.length)} of {count(total)} shown.</span>
        <button type="button" className="cursor-pointer text-blue-700 underline" onClick={() => setShowAll(value => !value)}>
          {showAll ? "Show fewer" : visits.length < total ? `Show ${visits.length}` : "Show all"}
        </button>
      </div>}
    </div>
  </Section>;
}

function Change({ now, before, format }: { now: number; before: number; format: (value: number) => string }) {
  if (format(now) === format(before)) return <>Same as before</>;
  const up = now > before;
  // A percentage means nothing when the earlier amount was zero or below.
  const percent = before > 0 ? Math.round(Math.abs(now / before - 1) * 100) : null;
  return <><span aria-hidden="true">{up ? "▲" : "▼"}</span><span className="sr-only">{up ? "Up" : "Down"}</span>{percent === null ? "" : percent ? ` ${percent}%` : " less than 1%"} (was {format(before)})</>;
}

function Tile({ label, value, extra, change }: { label: string; value: string; extra?: string[]; change?: ReactNode }) {
  return <div className="bg-white px-4 py-3">
    <dt className="text-sm text-gray-600">{label}</dt>
    <dd>
      <span className="block text-2xl font-semibold tabular-nums">{value}</span>
      {extra?.map(line => <span key={line} className="block text-sm text-gray-600">{line}</span>)}
      {change && <span className="block text-sm text-gray-600">{change}</span>}
    </dd>
  </div>;
}

function Unpriced({ visits }: { visits: number }) {
  return visits > 0 && <p className="mt-2 text-sm text-amber-800">
    {visits === 1 ? "1 visit has" : `${count(visits)} visits have`} no complete invoice, so the money shown does not include {visits === 1 ? "it" : "them"}.
  </p>;
}

function Totals({ data }: { data: PeriodStatistics }) {
  const { now, before } = data;
  const main = currenciesIn(now.billed, now.paid, now.expenses, now.other_income, before.billed, before.paid, before.expenses, before.other_income)[0] ?? "USD";
  const moneyTile = (label: string, amounts: Amounts, old: Amounts, more: string[] = []) => <Tile label={label}
    value={money(amounts[main] ?? 0, main)}
    extra={[...currenciesIn(amounts).filter(currency => currency !== main).map(currency => `and ${money(amounts[currency], currency)}`), ...more]}
    change={<Change now={amounts[main] ?? 0} before={old[main] ?? 0} format={value => money(value, main)} />} />;
  const days = now.days_to_results;
  return <>
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-gray-200 bg-gray-200 lg:grid-cols-4">
      <Tile label="Visits" value={count(now.visits)} change={<Change now={now.visits} before={before.visits} format={count} />} />
      <Tile label="New patients" value={count(now.new_patients)} change={<Change now={now.new_patients} before={before.new_patients} format={count} />} />
      {moneyTile("Billed", now.billed, before.billed)}
      {moneyTile("Paid", now.paid, before.paid)}
      {moneyTile("Expenses", now.expenses, before.expenses)}
      {moneyTile("Left after expenses", now.left, before.left,
        currenciesIn(now.other_income).map(currency => `with ${money(now.other_income[currency], currency)} other income`))}
      {moneyTile("Discounts given", now.discounts, before.discounts)}
      <Tile label="Average days to results" value={days === null ? "–" : days.toFixed(1)}
        change={days !== null && before.days_to_results !== null
          ? <Change now={days} before={before.days_to_results} format={value => value.toFixed(1)} /> : undefined} />
    </dl>
    <Unpriced visits={now.unpriced_visits} />
  </>;
}

function VisitsChart({ data, singleDay }: { data: PeriodStatistics; singleDay: boolean }) {
  const byDay = data.chart_unit === "day";
  const years = new Set(data.chart.map(({ date }) => date.slice(0, 4))).size;
  const title = singleDay ? "Visits in the last 7 days" : byDay ? "Visits by day" : "Visits by month";
  const label = byDay ? shortDay : years > 1 ? monthAndYear : shortMonth;
  return <Section title={title}>
    <ColumnChart title={title} series={[{ name: "Visits", color: "bg-blue-600" }]} format={count}
      labelEvery={Math.ceil(data.chart.length / (byDay ? 7 : 12))}
      points={data.chart.map(({ date, visits }) => ({ label: label(date), title: byDay ? dayAndYear(date) : `${monthName(date)} ${date.slice(0, 4)}`, values: [visits] }))} />
  </Section>;
}

function Owed({ data }: { data: OpenStatistics }) {
  const row = (item: OwedRow, isTotal: boolean) => <tr key={`${item.name}-${item.currency}`} className={`border-t border-gray-200 ${isTotal ? "font-semibold" : ""}`}>
    <th scope="row" dir="auto" className={`px-4 py-2.5 text-left ${isTotal ? "font-semibold" : "font-normal"}`}>{isTotal ? `Total in ${currencyName(item.currency)}` : item.name}</th>
    {item.amounts.map((amount, index) => <td key={index} className={`${cellStyle} ${index === 3 && amount && !isTotal ? "bg-red-50 text-red-800" : ""}`}>
      {amount ? money(amount, item.currency, true) : "–"}
    </td>)}
    <td className={cellStyle}>{money(item.total, item.currency, true)}</td>
  </tr>;
  return <Section title="Who still owes us" note="All unpaid amounts, by the month of the visit.">
    {data.owed.length === 0 ? <Empty>{data.unpriced_visits ? "Nothing to show." : "Everything is paid."}</Empty> : <div className="overflow-x-auto"><table className="w-full border border-gray-200">
      <thead className="bg-gray-100"><tr>
        <th scope="col" className="px-4 py-2.5 text-left font-semibold">Insurance company</th>
        {data.owed_months.map(month => <th key={month} scope="col" className={`${cellStyle} font-semibold`}>{monthName(month)}</th>)}
        <th scope="col" className={`${cellStyle} font-semibold`}>Older</th>
        <th scope="col" className={`${cellStyle} font-semibold`}>Total</th>
      </tr></thead>
      <tbody>{data.owed.map(item => row(item, false))}{data.owed_totals.map(item => row(item, true))}</tbody>
    </table></div>}
    <Unpriced visits={data.unpriced_visits} />
  </Section>;
}

function MoneyChart({ data, currency, picker }: { data: OpenStatistics; currency: string; picker: ReactNode }) {
  const title = `Money in and expenses in ${data.months[0].month.slice(0, 4)}, in ${currencyName(currency)}`;
  const axis = new Intl.NumberFormat("en-US", { notation: currency === "USD" ? "standard" : "compact" });
  return <Section title={title} note="Money in is what was paid for each month's visits, and any other income." action={picker}>
    <div aria-hidden="true" className="mb-3 flex gap-4 text-sm text-gray-600">
      <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-blue-600" />Money in</span>
      <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#ea6a1f]" />Expenses</span>
    </div>
    <ColumnChart title={title} series={[{ name: "Money in", color: "bg-blue-600" }, { name: "Expenses", color: "bg-[#ea6a1f]" }]}
      format={value => money(value, currency)} formatAxis={value => `${currency === "USD" ? "$" : ""}${axis.format(value)}`}
      points={data.months.map(({ month, money_in, expenses }) => ({ label: shortMonth(month), title: monthName(month), values: [money_in[currency] ?? 0, expenses[currency] ?? 0] }))} />
  </Section>;
}

function Details({ data, currency, picker }: { data: PeriodStatistics; currency: string; picker: ReactNode }) {
  const [order, setOrder] = useState<"count" | "money">("count");
  const inCurrency = (rows: { name: string; amounts: Amounts }[]) => rows
    .map(({ name, amounts }) => ({ name, value: amounts[currency] ?? 0 }))
    .filter(row => row.value > 0).sort((a, b) => b.value - a.value);
  const expenses = inCurrency(data.expenses);
  const items = (order === "count" ? data.items.map(({ name, count: value }) => ({ name, value })) : inCurrency(data.items)).slice(0, TOP_ITEMS);
  return <>
    <div className="grid gap-x-12 lg:grid-cols-2">
      <Section title="Visits by insurance company">
        {data.companies.length ? <BarList rows={data.companies.map(({ name, visits }) => ({ name, value: visits }))} format={count} /> : <Empty>No visits in these dates.</Empty>}
      </Section>
      <Section title={`Expenses by type, in ${currencyName(currency)}`}>
        {expenses.length ? <BarList rows={expenses} format={value => money(value, currency)} /> : <Empty>No expenses in {currencyName(currency)} in these dates.</Empty>}
      </Section>
    </div>
    <Section title="Top tests and panels" note={order === "money" ? `In ${currencyName(currency)}, before any discount on the visit.` : undefined}
      action={<div className="flex flex-wrap gap-x-6 gap-y-2">
        {order === "money" && picker}
        <Choices label="Order the tests and panels" options={[["count", "Most requested"], ["money", "Most money"]]} value={order} onChange={setOrder} />
      </div>}>
      {items.length ? <BarList rows={items} format={order === "count" ? count : value => money(value, currency)} /> : <Empty>No tests to show for these dates.</Empty>}
    </Section>
  </>;
}

export default function StatisticsPage() {
  const id = useId();
  const [period, setPeriod] = useState<PeriodName>("month");
  const [dates, setDates] = useState<Dates>(() => datesFor("month"));
  const [custom, setCustom] = useState({ start: dates.start, end: dates.end });
  const [customError, setCustomError] = useState("");
  const [chosenCurrency, setChosenCurrency] = useState("");
  const open = useLoaded(fetchOpenStatistics, "open", "Could not load the lists");
  const chosen = useLoaded(signal => fetchPeriodStatistics(dates, signal).then(loaded => ({ ...loaded, singleDay: dates.start === dates.end })), JSON.stringify(dates), "Could not load the numbers for these dates");

  const choosePeriod = (name: PeriodName) => {
    setPeriod(name);
    setCustomError("");
    if (name === "custom") setCustom({ start: dates.start, end: dates.end });
    else setDates(datesFor(name));
  };
  const showCustom = () => {
    const error = dateError(custom.start, "From") || dateError(custom.end, "To")
      || (custom.end < custom.start ? "The last date must not be before the first date." : "");
    setCustomError(error || "");
    if (!error) setDates(customDates(custom.start, custom.end));
  };

  const currencies = currenciesIn(
    ...(open.data?.months.flatMap(month => [month.money_in, month.expenses]) ?? []),
    ...(chosen.data ? [chosen.data.now.billed, chosen.data.now.paid, chosen.data.now.other_income, chosen.data.now.expenses] : []),
  );
  const currency = currencies.includes(chosenCurrency) ? chosenCurrency : currencies[0] ?? "USD";
  const picker = currencies.length > 1 && <Choices label="Currency" value={currency} onChange={setChosenCurrency}
    options={currencies.map(item => [item, item === "USD" ? "Dollars" : item === "LBP" ? "Pounds" : item])} />;

  return <div className="mx-auto max-w-6xl p-4 pb-16 sm:p-8">
    <h1 className="text-2xl font-semibold">Statistics</h1>

    {open.error ? <div className="mt-6"><Problem message={open.error} onRetry={open.retry} /></div>
      : open.data ? <ToDo data={open.data} /> : <p role="status" className="mt-6 text-gray-600">Loading what needs doing...</p>}

    <Section title="How the lab is doing" action={<Choices label="Dates" options={periodNames} value={period} onChange={choosePeriod} />}>
      {period === "custom" && <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); showCustom(); }}>
        {(["start", "end"] as const).map(side => <label key={side} className="text-sm font-medium text-gray-700">
          <span className="mb-1 block">{side === "start" ? "From" : "To"}</span>
          <input type="date" value={custom[side]} max={localToday()} className={dateStyle} aria-describedby={customError ? `${id}-error` : undefined}
            aria-invalid={!!customError} onChange={event => { setCustomError(""); setCustom(old => ({ ...old, [side]: event.target.value })); }} />
        </label>)}
        <ActionButton type="submit">Show</ActionButton>
        {customError && <p id={`${id}-error`} role="alert" className="w-full text-sm text-red-700">{customError}</p>}
      </form>}
      <p role="status" className="mb-3 text-sm text-gray-600">
        {chosen.loading ? "Loading..." : `${range(dates.start, dates.end)}, compared with ${range(dates.compareStart, dates.compareEnd)}.`}
      </p>
      {chosen.error && <Problem message={chosen.error} onRetry={chosen.retry} />}
      {chosen.data && <div className={chosen.loading ? "opacity-50" : ""}><Totals data={chosen.data} /></div>}
    </Section>

    {chosen.data && <div className={chosen.loading ? "opacity-50" : ""}>
      <VisitsChart data={chosen.data} singleDay={chosen.data.singleDay} />
    </div>}
    {open.data && <>
      <Owed data={open.data} />
      <MoneyChart data={open.data} currency={currency} picker={picker} />
    </>}
    {chosen.data && <div className={chosen.loading ? "opacity-50" : ""}>
      <Details data={chosen.data} currency={currency} picker={picker} />
    </div>}
  </div>;
}
