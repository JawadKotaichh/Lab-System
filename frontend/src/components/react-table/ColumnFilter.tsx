import { useEffect, useRef, useState } from "react";
import { useDebounce } from "./Debounce";
import { ArrowDown, ArrowUp, ArrowUpDown, Filter } from "lucide-react";
import type { Column } from "@tanstack/react-table";
import { ClearFilterButton } from "./ClearFilterButton";

export function ColumnFilter<TData, TValue>({
  column,
  placeholder,
  label,
  showFilter,
  toggleShowFilter,
  options,
  inputType = "text",
  withFilter,
}: {
  column: Column<TData, TValue>;
  placeholder: string;
  label: string;
  showFilter: boolean;
  toggleShowFilter: () => void;
  inputType?: string;
  options?: { value: string; label: string }[];
  withFilter: boolean;
}) {
  const initial = (column.getFilterValue() as string) ?? "";
  const [draft, setDraft] = useState(initial);
  const pendingEdit = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounced = useDebounce(draft, 3000);

  useEffect(() => {
    pendingEdit.current = false;
    setDraft(initial);
  }, [initial]);

  useEffect(() => {
    if (!pendingEdit.current || debounced !== draft) return;
    pendingEdit.current = false;
    const current = (column.getFilterValue() as string) ?? "";
    if (debounced !== current) {
      column.setFilterValue(debounced || undefined);
    }
  }, [debounced, draft, column]);

  const clearFilter = () => {
    pendingEdit.current = false;
    setDraft("");
    if (column.getFilterValue()) column.setFilterValue(undefined);
    inputRef.current?.focus();
  };

  const isFiltered = !!column.getFilterValue();
  const canSort = column.getCanSort();
  const sortDir = column.getIsSorted();

  return (
    <div>
      <div className="flex items-center justify-center mt-4">
        <span className="text-base whitespace-nowrap">{label}</span>

        {withFilter && (
          <>
            <button
              type="button"
              className="ml-2 p-1 cursor-pointer"
              onClick={toggleShowFilter}
              aria-label={showFilter ? "Hide filter" : "Show filter"}
              aria-expanded={showFilter}
              title={isFiltered ? "Filter is on" : "Filter"}
            >
              <Filter
                className={`w-5 h-5 transition-colors ${
                  isFiltered ? "text-blue-600" : "text-gray-500"
                }`}
              />
            </button>
          </>
        )}

        <button
          type="button"
          className={` p-1 ${sortDir ? "text-blue-600" : "text-gray-500"} ${
            canSort ? "cursor-pointer" : "cursor-not-allowed"
          }`}
          onClick={canSort ? column.getToggleSortingHandler() : undefined}
          disabled={!canSort}
          aria-label={
            sortDir === "asc"
              ? "Sorted ascending, click to toggle"
              : sortDir === "desc"
              ? "Sorted descending, click to toggle"
              : "Click to sort"
          }
        >
          {sortDir === "asc" ? (
            <ArrowUp className="w-5 h-5" />
          ) : sortDir === "desc" ? (
            <ArrowDown className="w-5 h-5" />
          ) : (
            <ArrowUpDown className="w-5 h-5" />
          )}
        </button>
      </div>

      {showFilter && (
        <div className="mt-2 flex items-center p-2">
          {options ? (
            <select
              autoFocus
              aria-label={`${label} filter`}
              className="border rounded p-1 flex-1 text-center h-9"
              value={(column.getFilterValue() as string) ?? ""}
              onChange={(e) => {
                pendingEdit.current = false;
                column.setFilterValue(e.target.value || undefined);
              }}
            >
              <option value="">All</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="relative flex-1 min-w-56">
              <input
                ref={inputRef}
                autoFocus
                aria-label={`${label} filter`}
                type={inputType}
                className={`border rounded py-1 pl-2 h-9 w-full text-center ${draft ? "pr-7" : "pr-2"}`}
                value={draft}
                onChange={(e) => { pendingEdit.current = true; setDraft(e.target.value); }}
                placeholder={placeholder}
              />
              {draft && (
                <ClearFilterButton
                  label={label}
                  onClick={clearFilter}
                  className="absolute right-1 top-1/2 -translate-y-1/2"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
