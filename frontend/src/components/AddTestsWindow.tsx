import { useCallback, useEffect, useMemo, useState } from "react";
import { getCoreRowModel, useReactTable, type ColumnDef, type ColumnFiltersState, type PaginationState, type SortingState } from "@tanstack/react-table";
import { useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../api";
import { buildLabTestFilters, useLabTestCategoryOptions } from "../hooks/useLabTestCategoryOptions";
import { sortParams } from "../hooks/usePersistedTableState";
import { tableHead, tableItem } from "../style";
import Pagination from "./Pagination";
import PickWindow from "./PickWindow";
import { ColumnFilter } from "./react-table/ColumnFilter";
import { useDebounce } from "./react-table/Debounce";
import GenericTable from "./react-table/GeneralTable";
import { getLabTestColumns } from "./tableData";
import type { labTest } from "./types";
import { fetchLabTestTypePaginated } from "./utils";

type Props = {
  // Tests already there cannot be ticked again.
  existingIds: Set<string>;
  existingNote: string;
  onAdd: (tests: labTest[]) => void;
  onClose: () => void;
};

export default function AddTestsWindow({ existingIds, existingNote, onAdd, onClose }: Props) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const name = useDebounce(search.trim(), 300);
  const [picked, setPicked] = useState<labTest[]>([]);
  const [data, setData] = useState<labTest[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 50 });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [showFilters, setShowFilters] = useState<Record<string, boolean>>({});
  const toggleFilter = useCallback((id: string) => setShowFilters(previous => ({ ...previous, [id]: !previous[id] })), []);
  const labTestCategoryOptions = useLabTestCategoryOptions();

  const toggle = useCallback((test: labTest) => setPicked(previous =>
    previous.some(other => other.lab_test_id === test.lab_test_id)
      ? previous.filter(other => other.lab_test_id !== test.lab_test_id)
      : [...previous, test]), []);

  // The columns must not change when a test is ticked, or its checkbox loses the focus.
  const columns = useMemo<ColumnDef<labTest>[]>(() => [
    {
      id: "pick",
      enableSorting: false,
      header: () => <span className="sr-only">Add</span>,
      cell: ({ row }) => <input type="checkbox" id={`pick-${row.id}`} className="h-5 w-5 cursor-pointer align-middle disabled:cursor-not-allowed"
        checked={row.getIsSelected() || !row.getCanSelect()} disabled={!row.getCanSelect()} onChange={() => toggle(row.original)} />,
    },
    ...getLabTestColumns(navigate, showFilters, toggleFilter, setError, { labTestCategoryOptions })
      .filter(column => column.id !== "actions")
      .map((column): ColumnDef<labTest> => "accessorKey" in column && column.accessorKey === "name" ? {
        ...column,
        header: ({ column }) => <ColumnFilter withFilter={false} column={column} label="Lab Test" placeholder="" showFilter={false} toggleShowFilter={() => {}} />,
        cell: ({ row }) => <label htmlFor={`pick-${row.id}`} className={`block ${row.getCanSelect() ? "cursor-pointer" : "text-gray-500"}`}>
          {row.original.name}{!row.getCanSelect() && <span className="block text-sm">{existingNote}</span>}
        </label>,
      } : column),
  ], [navigate, showFilters, toggleFilter, labTestCategoryOptions, toggle, existingNote]);

  const table = useReactTable({
    data,
    columns,
    pageCount: totalPages,
    state: { pagination, columnFilters, sorting, rowSelection: Object.fromEntries(picked.map(test => [test.lab_test_id, true])) },
    getRowId: test => test.lab_test_id,
    enableRowSelection: row => !existingIds.has(row.original.lab_test_id),
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    enableMultiSort: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
  });

  useEffect(() => {
    setPagination(previous => previous.pageIndex === 0 ? previous : { ...previous, pageIndex: 0 });
  }, [name, columnFilters, sorting]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchLabTestTypePaginated(pagination.pageIndex + 1, pagination.pageSize, { ...buildLabTestFilters(columnFilters), ...(name && { name }), ...sortParams(sorting) }, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setData(result.lab_tests);
        setTotalPages(result.total_pages);
        setTotal(result.TotalNumberOfTests);
      })
      .catch(error => { if (!controller.signal.aborted) setError(getApiErrorMessage(error, "Could not load lab tests")); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pagination, columnFilters, sorting, name]);

  return <PickWindow title="Add lab tests" searchLabel="Search by test name" search={search} onSearch={setSearch}
    loading={loading} error={error} noun="test"
    picked={picked.map(test => ({ id: test.lab_test_id, name: test.name }))}
    onUnpick={id => setPicked(previous => previous.filter(test => test.lab_test_id !== id))}
    onAdd={() => { onAdd(picked); onClose(); }} onClose={onClose}>
    <GenericTable table={table} loading={loading} tableHeadStyle={tableHead} cellStyle={tableItem} noDataMessage="No lab tests found" />
    <Pagination TotalNumberOfPaginatedItems={total} currentPage={pagination.pageIndex + 1} totalPages={totalPages}
      setCurrentPage={page => setPagination(previous => ({ ...previous, pageIndex: page - 1 }))}
      pageSize={pagination.pageSize} setPageSize={pageSize => setPagination({ pageIndex: 0, pageSize })} />
  </PickWindow>;
}
