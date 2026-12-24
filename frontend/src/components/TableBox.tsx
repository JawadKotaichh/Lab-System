import { useEffect, useRef, useState, type ReactNode } from "react";

// Lets a wide table scroll inside its own box, so the page never scrolls sideways.
// Scrolling is on only when the table does not fit, because it stops the table
// header from staying in view while the page scrolls. On a computer the box is also
// shorter than the screen, so its scrollbar and the header are always in reach.
// The table must be the only child.
export default function TableBox({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [tooWide, setTooWide] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const table = box?.firstElementChild;
    if (!box || !(table instanceof HTMLElement)) return;
    const observer = new ResizeObserver(() => setTooWide(table.offsetWidth > box.clientWidth));
    observer.observe(box);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} data-scroll={tooWide || undefined} className="group/table w-full data-scroll:overflow-x-auto lg:data-scroll:max-h-[75dvh]">
      {children}
    </div>
  );
}
