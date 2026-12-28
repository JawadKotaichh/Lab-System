import { Fragment, useEffect, useState } from "react";
import { getApiErrorMessage } from "../../api";
import { tableItem, tableItemPanel } from "../../style";
import Pagination from "../Pagination";
import PickWindow from "../PickWindow";
import TableBox from "../TableBox";
import { useDebounce } from "../react-table/Debounce";
import renderNormalValue from "../renderNormalValue";
import type { labPanel } from "../types";
import { fetchLabPanelsPaginated, fetchLabPanelWithTests } from "../utils";

type Props = {
  // What the visit already has. A visit can't have the same test twice.
  existingPanelIds: Set<string>;
  existingTestIds: Set<string>;
  // Throws when the panels can't be added; nothing is added then.
  onAdd: (panels: labPanel[]) => void;
  onClose: () => void;
};

const sharedNames = (panel: labPanel, testIds: Set<string>) =>
  panel.lab_tests.filter(test => testIds.has(test.lab_test_id)).map(test => test.name).join(", ");

export default function LabPanelsTable({ existingPanelIds, existingTestIds, onAdd, onClose }: Props) {
  const [panels, setPanels] = useState<labPanel[]>([]);
  const [picked, setPicked] = useState<labPanel[]>([]);
  const [search, setSearch] = useState("");
  const name = useDebounce(search.trim(), 300);
  const [page, setPage] = useState({ number: 1, size: 50 });
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setPage(previous => previous.number === 1 ? previous : { ...previous, number: 1 }); }, [name]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchLabPanelsPaginated(page.number, page.size, name ? { panel_name: name } : {}, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setPanels(result.lab_panels);
        setTotalPages(result.total_pages);
        setTotal(result.TotalNumberOfLabPanels);
      })
      .catch(error => { if (!controller.signal.aborted) setError(getApiErrorMessage(error, "Could not load lab panels")); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, name]);

  const isPicked = (panel: labPanel) => picked.some(other => other.id === panel.id);
  // Why a panel can't be ticked, or "" when it can.
  const blockedReason = (panel: labPanel): string => {
    if (existingPanelIds.has(panel.id)) return "Already in this visit";
    if (isPicked(panel)) return "";
    if (!panel.lab_tests.length) return "This panel has no tests";
    const inVisit = sharedNames(panel, existingTestIds);
    if (inVisit) return `Has tests already in this visit: ${inVisit}`;
    for (const other of picked) {
      const shared = sharedNames(panel, new Set(other.lab_tests.map(test => test.lab_test_id)));
      if (shared) return `Has tests that are also in ${other.panel_name}: ${shared}`;
    }
    return "";
  };
  const toggle = (panel: labPanel) => {
    setError("");
    setPicked(previous => previous.some(other => other.id === panel.id)
      ? previous.filter(other => other.id !== panel.id) : [...previous, panel]);
  };
  const add = async () => {
    setAdding(true);
    setError("");
    try {
      // Older backend list responses omit test IDs; the detail endpoint has them.
      onAdd(await Promise.all(picked.map(async panel => panel.lab_tests.some(test => !test.lab_test_id)
        ? (await fetchLabPanelWithTests(panel.id)).lab_panel : panel)));
      onClose();
    } catch (error) {
      setError(getApiErrorMessage(error, "Could not add these lab panels"));
      setAdding(false);
    }
  };

  return <PickWindow title="Add lab panels" searchLabel="Search by panel name" search={search} onSearch={setSearch}
    loading={loading} error={error} noun="panel" adding={adding}
    picked={picked.map(panel => ({ id: panel.id, name: panel.panel_name }))}
    onUnpick={id => setPicked(previous => previous.filter(panel => panel.id !== id))}
    onAdd={() => void add()} onClose={onClose}>
    {!panels.length ? <p className="py-6 text-center">{loading ? "Loading…" : "No lab panels found"}</p> : <TableBox>
      <table className="mt-4 w-full table-auto border bg-white text-center">
        <tbody>
          {panels.map(panel => {
            const reason = blockedReason(panel);
            return <Fragment key={panel.id}>
              <tr className="border">
                <td colSpan={6} className="px-4 py-2 text-left">
                  <label className={`inline-flex items-center gap-3 ${reason ? "text-gray-500" : "cursor-pointer"}`}>
                    <input type="checkbox" className="h-5 w-5 shrink-0 cursor-pointer disabled:cursor-not-allowed" disabled={Boolean(reason) || adding}
                      checked={isPicked(panel) || existingPanelIds.has(panel.id)} onChange={() => toggle(panel)} />
                    <span><span className="block text-xl font-bold">{panel.panel_name}</span>{reason && <span className="block text-sm">{reason}</span>}</span>
                  </label>
                </td>
              </tr>
              <tr>
                <th className={tableItemPanel}>Nssf ID</th>
                <th className={tableItemPanel}>Lab Test</th>
                <th className={tableItemPanel}>Category</th>
                <th className={tableItemPanel}>Unit</th>
                <th className={tableItemPanel}>Price</th>
                <th className={tableItemPanel}>Normal Value</th>
              </tr>
              {panel.lab_tests.map((test, index) => <tr key={test.lab_test_id ?? index}>
                <td className={tableItem}>{test.nssf_id}</td>
                <td className={tableItem}>{test.name}</td>
                <td className={tableItem}>{test.lab_test_category_name}</td>
                <td className={tableItem}>{test.unit}</td>
                <td className={tableItem}>{test.price}</td>
                <td className={tableItem}>
                  {test.normal_value_list?.length
                    ? test.normal_value_list.map((value, i) => <div key={i} className="whitespace-pre-line">{renderNormalValue(value)}</div>)
                    : <span className="text-gray-400">—</span>}
                </td>
              </tr>)}
            </Fragment>;
          })}
        </tbody>
      </table>
    </TableBox>}
    <Pagination TotalNumberOfPaginatedItems={total} currentPage={page.number} totalPages={totalPages}
      setCurrentPage={number => setPage(previous => ({ ...previous, number }))}
      pageSize={page.size} setPageSize={size => setPage({ number: 1, size })} />
  </PickWindow>;
}
