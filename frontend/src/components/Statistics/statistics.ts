import api from "../../api";
import { localToday } from "../utils";

// Dollars and pounds are never added together, so every total is kept by currency.
export type Amounts = Record<string, number>;

export type PeriodTotals = {
  visits: number;
  new_patients: number;
  billed: Amounts;
  paid: Amounts;
  other_income: Amounts;
  expenses: Amounts;
  left: Amounts;
  discounts: Amounts;
  days_to_results: number | null;
  unpriced_visits: number;
};
export type PeriodStatistics = {
  now: PeriodTotals;
  before: PeriodTotals;
  chart_unit: "day" | "month";
  chart: { date: string; visits: number }[];
  companies: { name: string; visits: number }[];
  expenses: { name: string; amounts: Amounts }[];
  items: { name: string; count: number; amounts: Amounts }[];
};
export type OpenVisit = {
  visit_id: string;
  patient_name: string;
  visit_date: string;
  total_results: number;
  missing_results: number;
  unpaid: number;
  currency: string;
};
export type OwedRow = { name: string; currency: string; amounts: number[]; total: number };
export type OpenVisits = { count: number; visits: OpenVisit[] };
export type OpenStatistics = {
  waiting: OpenVisits;
  ready: OpenVisits;
  unpaid: OpenVisits;
  owed_months: string[];
  owed: OwedRow[];
  owed_totals: OwedRow[];
  unpriced_visits: number;
  months: { month: string; money_in: Amounts; expenses: Amounts }[];
};

export const fetchOpenStatistics = async (signal: AbortSignal): Promise<OpenStatistics> =>
  (await api.get("/statistics/open", { signal })).data;

export const fetchPeriodStatistics = async (dates: Dates, signal: AbortSignal): Promise<PeriodStatistics> =>
  (await api.get("/statistics/period", {
    signal,
    params: { start_date: dates.start, end_date: dates.end, compare_start: dates.compareStart, compare_end: dates.compareEnd },
  })).data;

export type PeriodName = "today" | "month" | "lastMonth" | "year" | "custom";
export type Dates = { start: string; end: string; compareStart: string; compareEnd: string };

// Dates are kept as YYYY-MM-DD and worked out at noon UTC, so clock changes cannot move them.
const toDate = (day: string) => new Date(`${day}T12:00:00Z`);
const toText = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (day: string, days: number) => {
  const date = toDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toText(date);
};
// 31 March one month earlier is 28 or 29 February.
const addMonths = (day: string, months: number) => {
  const date = toDate(day);
  const wanted = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(wanted, date.getUTCDate()));
  return toText(date);
};
const daysBetween = (start: string, end: string) =>
  Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000);

export function datesFor(name: Exclude<PeriodName, "custom">): Dates {
  const today = localToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  if (name === "today") return { start: today, end: today, compareStart: addDays(today, -1), compareEnd: addDays(today, -1) };
  if (name === "month") return { start: monthStart, end: today, compareStart: addMonths(monthStart, -1), compareEnd: addMonths(today, -1) };
  if (name === "lastMonth") return {
    start: addMonths(monthStart, -1), end: addDays(monthStart, -1),
    compareStart: addMonths(monthStart, -2), compareEnd: addDays(addMonths(monthStart, -1), -1),
  };
  const yearStart = `${today.slice(0, 4)}-01-01`;
  return { start: yearStart, end: today, compareStart: addMonths(yearStart, -12), compareEnd: addMonths(today, -12) };
}

// The user's own dates are compared with the same number of days just before them.
export const customDates = (start: string, end: string): Dates => ({
  start, end, compareStart: addDays(start, -daysBetween(start, end) - 1), compareEnd: addDays(start, -1),
});

const show = (day: string, options: Intl.DateTimeFormatOptions) =>
  toDate(day).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
export const shortDay = (day: string) => show(day, { day: "numeric", month: "short" });
export const dayAndYear = (day: string) => show(day, { day: "numeric", month: "short", year: "numeric" });
export const monthName = (day: string) => show(day, { month: "long" });
export const shortMonth = (day: string) => show(day, { month: "short" });
export const monthAndYear = (day: string) => show(day, { month: "short", year: "2-digit" });
export const range = (start: string, end: string) =>
  start === end ? dayAndYear(start) : `${dayAndYear(start)} to ${dayAndYear(end)}`;

export const count = (value: number) => Math.round(value).toLocaleString("en-US");
// Cents show only when there are some, and only where the exact amount matters.
export function money(value: number, currency: string, exact = false): string {
  const cents = exact && currency !== "LBP" && Math.round(value * 100) % 100 !== 0 ? 2 : 0;
  const text = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: cents });
  const sign = value < 0 && /[1-9]/.test(text) ? "-" : "";
  return currency === "USD" ? `${sign}$${text}` : `${sign}${text} ${currency}`;
}
export const currencyName = (currency: string) =>
  currency === "USD" ? "dollars" : currency === "LBP" ? "Lebanese pounds" : currency;

// Dollars come first.
export function currenciesIn(...amounts: Amounts[]): string[] {
  const found = new Set(amounts.flatMap(item => Object.keys(item)));
  return [...found].sort((a, b) => Number(b === "USD") - Number(a === "USD") || a.localeCompare(b));
}
