import type { ReactNode } from "react";

const NAVY = "#07072B";
const BLOOD = "#A3130F";
const SERUM = "#F0D184";
const RACK_BLUE = "#2563EB";

const icons = {
  results: <><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M8.5 14.5l2.3 2.3 4.7-4.7" /></>,
  call: <path d="M6 3h3l1.5 5-2 1.5a12 12 0 0 0 6 6l1.5-2 5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" />,
  // WhatsApp's own icon: keep its shape and its green.
  whatsapp: <path fill="#25D366" stroke="none" fillRule="evenodd" clipRule="evenodd" transform="translate(-16 -11.5)" d="M27.7462 12.4474c2.9024.014 5.7034 1.1536 7.7986 3.1621 2.1456 2.057 3.3822 4.8152 3.4903 7.7856.1056 2.9007-.9071 5.7501-2.8279 7.9262-2.1067 2.3867-5.0371 3.7574-8.2021 3.8483a11.3615 11.3615 0 0 1-.325.0046c-1.7054 0-3.3949-.3845-4.9252-1.1209l-5.9481 1.323a.0874.0874 0 0 1-.1033-.0974l1.0048-6.0144c-.8575-1.5668-1.3361-3.3321-1.3877-5.1278-.087-3.0341 1.0127-5.9203 3.0966-8.1273 2.1606-2.2882 5.1111-3.562 8.2727-3.562h.0563Zm-.0633 1.9717a9.576 9.576 0 0 0-.2728.0039c-5.1765.1485-9.2671 4.4807-9.1186 9.6572.0454 1.5806.4907 3.1322 1.2878 4.4869l.173.2936-.7445 4.0812 4.0387-.9533.305.1587c1.3307.6924 2.8218 1.0553 4.3283 1.0553.0895 0 .1792-.0013.2687-.0039 5.1766-.1484 9.2672-4.4806 9.1187-9.6571-.1459-5.0851-4.3294-9.1225-9.3843-9.1225Zm-3.9285 3.9024c.1899.0059.3802.0113.5462.0235.2029.0146.4275.031.6265.5128.2362.5721.747 2.0004.8139 2.1453.0669.1449.1093.313.0084.5007-.1009.1873-.1521.3049-.2995.467-.1477.1623-.3111.3628-.4431.4867-.1474.1379-.3006.2879-.143.5785.1575.2907.701 1.2424 1.5255 2.0249 1.0596 1.0056 1.9093 1.3374 2.2468 1.4948.1218.0569.223.0839.3114.0839.1214 0 .2185-.0509.3112-.1448.1776-.18.712-.8036.937-1.0905.1177-.1501.2243-.2033.34-.2033.0926 0 .1911.0341.3061.08.2584.1032 1.639.8366 1.9198.9881.2808.1514.4686.2287.5363.3497.0676.1216.05.6927-.2081 1.3517-.2581.6591-1.4419 1.2661-1.9662 1.2975-.1535.0093-.3045.0307-.501.0307-.4751 0-1.2159-.1251-2.8986-.8498-2.8631-1.2329-4.6017-4.2625-4.7385-4.4571-.1365-.1949-1.1167-1.5831-1.0736-2.9873.0431-1.404.801-2.0718 1.0712-2.3493.259-.2661.5558-.334.7474-.334l.0239.0003Z" />,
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
