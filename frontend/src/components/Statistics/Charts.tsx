import { useState, type PointerEvent } from "react";

type Series = { name: string; color: string };
type Point = { label: string; title?: string; values: number[] };

// Finds an easy number, such as 200 or 5,000, that splits the chart into at most four parts.
function chartStep(highest: number) {
  if (highest <= 4) return 1;
  const size = 10 ** Math.floor(Math.log10(highest / 4));
  return [1, 2, 2.5, 5, 10].map(part => part * size).find(step => Number.isInteger(step) && highest / step <= 4) ?? 10 * size;
}

export function ColumnChart({ title, series, points, format, formatAxis = format, labelEvery = 1 }: {
  title: string;
  series: Series[];
  points: Point[];
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  labelEvery?: number;
}) {
  const [shown, setShown] = useState<{ index: number; x: number; y: number } | null>(null);
  // An amount below zero has no bar, but its number still shows.
  const step = chartStep(Math.max(0, ...points.flatMap(point => point.values)));
  const top = Math.max(1, Math.ceil(Math.max(0, ...points.flatMap(point => point.values)) / step)) * step;
  const lines = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const describe = (point: Point) => series.map(({ name }, index) => `${name}: ${format(point.values[index])}`);
  const point = (index: number) => (event: PointerEvent) => setShown({ index, x: event.clientX, y: event.clientY });
  const current = shown && points[shown.index];

  return <div role="img" aria-label={`${title}. ${points.map(item => `${item.title ?? item.label}, ${describe(item).join(", ")}`).join(". ")}`}
    className="relative mb-7 h-52 pl-14">
    {lines.map(line => <div key={line} className="absolute left-14 right-0 border-t border-gray-200" style={{ bottom: `${line / top * 100}%` }}>
      <span className="absolute -top-2.5 right-full whitespace-nowrap pr-2 text-xs text-gray-600">{formatAxis(line)}</span>
    </div>)}
    <div className="relative flex h-full" onPointerLeave={() => setShown(null)}>
      {points.map((item, index) => <div key={index} className="relative flex min-w-0 flex-1 items-end justify-center gap-0.5 hover:bg-gray-900/5"
        onPointerMove={point(index)} onPointerDown={point(index)}>
        {series.map(({ name, color }, position) => <div key={name} className={`max-w-6 rounded-t ${color}`}
          style={{ width: series.length > 1 ? "38%" : "68%", height: `${Math.max(0, item.values[position]) / top * 100}%` }} />)}
        {index % labelEvery === 0 && <span className="absolute top-full mt-1 whitespace-nowrap text-xs text-gray-600">{item.label}</span>}
      </div>)}
    </div>
    {shown && current && <div className="pointer-events-none fixed z-50 rounded-md bg-gray-900 px-3 py-2 text-sm text-white"
      style={{ left: Math.min(shown.x + 12, window.innerWidth - 190), top: Math.max(8, shown.y - 80) }}>
      <p className="font-medium">{current.title ?? current.label}</p>
      {describe(current).map(line => <p key={line}>{line}</p>)}
    </div>}
  </div>;
}

export function BarList({ rows, format }: { rows: { name: string; value: number }[]; format: (value: number) => string }) {
  const highest = Math.max(0, ...rows.map(row => row.value));
  return <ul>
    {rows.map(({ name, value }, index) => <li key={`${name}-${index}`} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 py-1.5 sm:grid-cols-[11rem_1fr_auto]">
      <span dir="auto" className="min-w-0 break-words">{name}</span>
      <span aria-hidden="true" className="block h-3.5 rounded-r bg-blue-600" style={{ width: `${highest ? Math.max(0, value) / highest * 100 : 0}%` }} />
      <span className="min-w-16 text-right tabular-nums">{format(value)}</span>
    </li>)}
  </ul>;
}
