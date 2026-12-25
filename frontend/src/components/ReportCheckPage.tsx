import axios from "axios";
import { CircleCheck, CircleX } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { baseURLL, getApiErrorMessage } from "../api";
import ActionButton from "./ActionButton";
import { homePath, homeText, LAB_PHONE } from "./HomePage/homeContent";

type ReportCheck = { kind: "result" | "invoice"; initials: string; date: string; invoice_number: number | null };
type State =
  | { status: "loading" }
  | { status: "found"; report: ReportCheck }
  | { status: "missing" }
  | { status: "error"; message: string };

// Opened by scanning the QR code of a result report or an invoice, so nobody needs to sign in.
export default function ReportCheckPage() {
  const { code = "" } = useParams();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    api.get<ReportCheck>(`/public/report-check/${encodeURIComponent(code)}`)
      .then(({ data }) => { if (!cancelled) setState({ status: "found", report: data }); })
      .catch(error => {
        if (cancelled) return;
        setState(axios.isAxiosError(error) && error.response?.status === 404
          ? { status: "missing" }
          : { status: "error", message: getApiErrorMessage(error, "Could not check this code") });
      });
    return () => { cancelled = true; };
  }, [code, attempt]);

  const report = state.status === "found" ? state.report : null;
  const isInvoice = report?.kind === "invoice";
  const details: [string, string | number][] = report ? [
    ...(report.invoice_number === null ? [] : [["Invoice number", report.invoice_number] as [string, number]]),
    ["Patient initials", report.initials],
    [isInvoice ? "Visit date" : "Report date", report.date],
  ] : [];

  return (
    <main className="flex min-h-screen w-full flex-col items-center bg-white px-4 py-10">
      {/* These pages must not show up in search results. */}
      <meta name="robots" content="noindex" />
      <img src={`${baseURLL}/branding/logo`} alt="" className="h-28 w-auto object-contain" />
      <h1 className="mt-4 text-center text-xl font-semibold text-gray-900">{homeText.en.centerName}</h1>
      <p className="mt-1 text-center text-sm text-gray-600">Document check</p>

      <div aria-live="polite" className="mt-6 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        {state.status === "loading" && <p className="text-center text-gray-600">Checking…</p>}

        {report && <>
          <p className="flex items-center gap-3 rounded-lg border border-green-300 bg-green-50 p-4 font-medium text-green-800">
            <CircleCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
            This {isInvoice ? "invoice" : "report"} was issued by our lab
          </p>
          <dl className="mt-4 divide-y divide-gray-200 text-gray-900">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-gray-600">{label}</dt>
                <dd dir="auto" className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-gray-600">
            Make sure these match the {isInvoice ? "invoice" : "report"} you have. {isInvoice ? "Prices" : "Results"} are not shown here. To compare them,
            ask the patient to sign in on this website and show you the original.
          </p>
        </>}

        {state.status === "missing" && <>
          <p className="flex items-center gap-3 rounded-lg border border-red-300 bg-red-50 p-4 font-medium text-red-800">
            <CircleX className="h-6 w-6 shrink-0" aria-hidden="true" />
            We could not find this document
          </p>
          <p className="mt-4 text-sm text-gray-600">
            This code does not match any report or invoice from our lab. Please call us to check:{" "}
            <a href={LAB_PHONE.href} className="whitespace-nowrap font-medium text-blue-700 hover:underline">{LAB_PHONE.label}</a>
          </p>
        </>}

        {state.status === "error" && <>
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{state.message}</p>
          <ActionButton variant="secondary" onClick={() => setAttempt(count => count + 1)}>Try again</ActionButton>
        </>}
      </div>

      <Link to={homePath.en} className="mt-6 text-sm text-blue-700 hover:underline">Go to our website</Link>
    </main>
  );
}
