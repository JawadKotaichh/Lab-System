import { useId, type ReactNode } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { LoaderCircle, Search, X } from "lucide-react";
import ActionButton from "./ActionButton";
import CloseButton from "./CloseButton";

type Props = {
  title: string;
  searchLabel: string;
  search: string;
  onSearch: (text: string) => void;
  loading: boolean;
  error: string;
  picked: { id: string; name: string }[];
  onUnpick: (id: string) => void;
  // What is being added, for the button: "test" gives "Add 3 tests".
  noun: string;
  adding?: boolean;
  onAdd: () => void;
  onClose: () => void;
  children: ReactNode;
};

// Window for ticking several items and adding them together. Ticks stay while the
// search changes, and nothing is added until the Add button is pressed.
export default function PickWindow({ title, searchLabel, search, onSearch, loading, error, picked, onUnpick, noun, adding = false, onAdd, onClose, children }: Props) {
  const searchId = useId();
  return <Dialog open className="relative z-50"
    // Escape or a click outside must not throw away ticked items.
    onClose={() => { if (!picked.length) onClose(); }}>
    <DialogBackdrop className="fixed inset-0 bg-slate-900/45" />
    <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-6">
      <DialogPanel className="flex h-[90dvh] w-full max-w-[96rem] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="shrink-0 border-b border-slate-200 px-4 pb-4 pt-3 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <DialogTitle className="text-xl font-semibold text-slate-900">{title}</DialogTitle>
            <CloseButton label="Close without adding" disabled={adding} onClick={onClose} />
          </div>
          <label htmlFor={searchId} className="mb-1 block text-sm font-medium text-gray-700">{searchLabel}</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input id={searchId} type="search" data-autofocus autoComplete="off" value={search} onChange={event => onSearch(event.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-10 focus:outline-blue-500" />
            {loading && <LoaderCircle className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-gray-500" role="status" aria-label="Loading" />}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto px-4 sm:px-6" aria-busy={loading}>{children}</div>

        <footer className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {picked.length ? <ul aria-label={`Ticked ${noun}s`} className="flex max-h-24 min-w-0 flex-1 basis-60 flex-wrap gap-2 overflow-y-auto">
              {picked.map(item => <li key={item.id} className="max-w-full">
                <button type="button" disabled={adding} onClick={() => onUnpick(item.id)} aria-label={`Remove ${item.name}`}
                  className="inline-flex min-h-8 max-w-full cursor-pointer items-center gap-2 rounded-lg bg-blue-100 px-3 py-1 text-left text-sm text-blue-800 hover:bg-blue-200 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed">
                  <span className="min-w-0 break-words">{item.name}</span><X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </li>)}
            </ul> : <p className="text-sm text-gray-600">Tick the {noun}s you want to add.</p>}
            <div className="ml-auto flex gap-3">
              <ActionButton variant="secondary" disabled={adding} onClick={onClose}>Cancel</ActionButton>
              <ActionButton busy={adding} disabled={!picked.length} onClick={onAdd}>
                {picked.length ? `Add ${picked.length} ${noun}${picked.length === 1 ? "" : "s"}` : `Add ${noun}s`}
              </ActionButton>
            </div>
          </div>
        </footer>
      </DialogPanel>
    </div>
  </Dialog>;
}
