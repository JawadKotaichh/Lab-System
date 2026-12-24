import type { ReactNode } from "react";

const NAVY = "#07072B";
const BLOOD = "#A3130F";
const SERUM = "#F0D184";
const RACK_BLUE = "#2563EB";

const icons = {
  results: <><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M8.5 14.5l2.3 2.3 4.7-4.7" /></>,
  call: <path d="M6 3h3l1.5 5-2 1.5a12 12 0 0 0 6 6l1.5-2 5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" />,
  whatsapp: <><path d="M4 20l1.3-4A8 8 0 1 1 8.5 19z" /><path d="M9 11h.01M12 11h.01M15 11h.01" /></>,
  location: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  facebook: <path d="M14.5 21v-8h3l.5-3.5h-3.5V7.5c0-1 .5-1.8 1.9-1.8H18V2.7A17 17 0 0 0 15.5 2.5c-2.6 0-4.5 1.6-4.5 4.6v2.4H8V13h3v8z" />,
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M16.8 7.2h.01" /></>,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  laboratory: <path d="M8 3h8M9.5 3v14.5a2.5 2.5 0 0 0 5 0V3M9.5 11h5" />,
  clinics: <><path d="M7 3H5v5.5a4.5 4.5 0 0 0 9 0V3h-2M9.5 13v2.5a5 5 0 0 0 10 0V13" /><circle cx="19.5" cy="11" r="2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

const rackTubes = [
  { cap: "#8C68B5", bloodTop: 150 },
  { cap: "#6FAEDC", bloodTop: 185 },
  { cap: "#E0A32A", bloodTop: 135, hasSerum: true },
  { cap: "#D3201B", bloodTop: 165 },
  { cap: "#3B9460", bloodTop: 200 },
];

export function TubeRack() {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 392">
      {rackTubes.map(({ cap, bloodTop, hasSerum }, index) => {
        const x = 48 + index * 90;
        const glass = `M${x} 70h64v240a32 32 0 0 1-64 0z`;
        return (
          <g key={cap}>
            <path d={glass} fill="#fff" />
            <path d={`M${x + 6} ${bloodTop}h52V310a26 26 0 0 1-52 0z`} fill={BLOOD} />
            {hasSerum && <path d={`M${x + 6} ${bloodTop}h52v62h-52z`} fill={SERUM} />}
            <path d={glass} fill="none" stroke={NAVY} strokeWidth="3" />
            <rect x={x - 7} y="24" width="78" height="56" rx="8" fill={cap} stroke={NAVY} strokeWidth="3" />
            <path d={`M${x + 10} 36v32M${x + 24} 36v32M${x + 40} 36v32M${x + 54} 36v32`} stroke={NAVY} strokeOpacity=".3" strokeWidth="3" />
          </g>
        );
      })}
      <rect x="8" y="232" width="504" height="34" rx="6" fill={RACK_BLUE} />
      <rect x="8" y="352" width="504" height="34" rx="6" fill={RACK_BLUE} />
      <path d="M22 266v86M498 266v86" stroke={RACK_BLUE} strokeWidth="16" />
    </svg>
  );
}
