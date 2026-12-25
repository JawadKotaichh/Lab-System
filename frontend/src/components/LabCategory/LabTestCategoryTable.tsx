import ActionButton from "../ActionButton";
import { getApiErrorMessage } from "../../api";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
} from "@tanstack/react-table";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { labTestCategoryParams } from "../types";
import { fetchLabTestCategoryPaginated } from "../utils";
import {
  pageListTitle,
  // tableCreateButton,
  tableHead,
  tableItem,
} from "../../style";
import { useNavigate } from "react-router-dom";
import Pagination from "../Pagination";
import { getLabTestCategoryColumns } from "../tableData";
import GenericTable from "../react-table/GeneralTable";
import { handleCreateLabTestCategory } from "../Function";
import { sortParams, usePersistedTableState } from "../../hooks/usePersistedTableState";
import { Tag } from "lucide-react";

const LabTestCategoryTable = () => {
  const [data, setData] = useState<labTestCategoryParams[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalNumberOfPaginatedItems, setTotalNumberOfPaginatedItems] =
    useState(0);

  const {
    sorting,
    setSorting,
    pagination,
    setPagination,
    columnFilters,
    setColumnFilters,
    showFilters,
    setShowFilters,
  } = usePersistedTableState();
  const currentPage = pagination.pageIndex + 1;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [refreshKey, setRefreshKey] = useState(0);
  const navigate = useNavigate();
  const toggleFilter = useCallback((colId: string) =>
    setShowFilters((s) => ({ ...s, [colId]: !s[colId] })), [setShowFilters]);

  const handleSetPage = (page: number) => {
    setPagination((old) => ({ ...old, pageIndex: page - 1 }));
  };
  const handleSetPageSize = (size: number) => {
    setPagination((old) => ({ ...old, pageSize: size, pageIndex: 0 }));
  };

  const labTestCategoryCols = useMemo(() => getLabTestCategoryColumns(
    navigate,
    showFilters,
    toggleFilter,
    setError
  ), [navigate, showFilters, toggleFilter, setError]);

  const table = useReactTable({
    data,
    columns: labTestCategoryCols,
    pageCount: totalPages,
    state: { pagination, columnFilters, sorting },
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    enableMultiSort: false,
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  useEffect(() => {
    const controller = new AbortController();
    const loadPage = async () => {
      setLoading(true);
      setError("");
      try {
        const filters = columnFilters.reduce<Record<string, string>>(
          (acc, f) => {
            acc[f.id] = String(f.value);
            return acc;
          },
          {}
        );
        const res = await fetchLabTestCategoryPaginated(
          pagination.pageIndex + 1,
          pagination.pageSize,
          { ...filters, ...sortParams(sorting) },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setData(res.lab_test_categories);
        setTotalPages(Math.max(1, res.total_pages));
        setTotalNumberOfPaginatedItems(res.TotalNumberOfLabTestCategories);
      } catch (err) {
        if (!controller.signal.aborted) setError(getApiErrorMessage(err, "Could not load lab test categories"));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadPage();
    return () => controller.abort();
  }, [pagination.pageIndex, pagination.pageSize, columnFilters, sorting, refreshKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleRefresh = () => setRefreshKey((prev) => prev + 1);
    window.addEventListener("lab-test-category-deleted", handleRefresh);
    return () =>
      window.removeEventListener("lab-test-category-deleted", handleRefresh);
  }, []);


  return (
    <div className="p-8 bg-white">
      {/* <div className="grid grid-cols-2">
        <h1 className={pageListTitle}>Lab Test Categories</h1>
        <button
          className={`${tableCreateButton} ml-auto text-xl`}
          onClick={() => handleCreateLabTestCategory(navigate)}
        >
          Create Lab Test Category
        </button>
      </div> */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h1 className={pageListTitle}>Lab Test Categories</h1>

        <ActionButton type="button" onClick={() => handleCreateLabTestCategory(navigate)} variant="primary">
          <Tag className="h-4 w-4" />
          Create Lab Test Category
        </ActionButton>
      </div>
      {error && <div role="alert" className="my-3 rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">{error}</div>}

      {loading && <p role="status" className="my-3 text-sm text-gray-600">Loading lab test categories…</p>}
      <GenericTable
        table={table}
        loading={loading}
        tableHeadStyle={tableHead}
        cellStyle={tableItem}
        noDataMessage="No lab test categories found"
      />
      <Pagination
        TotalNumberOfPaginatedItems={totalNumberOfPaginatedItems}
        currentPage={currentPage}
        totalPages={totalPages}
        setCurrentPage={handleSetPage}
        pageSize={pagination.pageSize}
        setPageSize={handleSetPageSize}
      />
    </div>
  );
};

export default LabTestCategoryTable;
