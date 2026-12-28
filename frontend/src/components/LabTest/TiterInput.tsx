import { useEffect, useState } from "react";

// Read "1/40", "<1/40", "1:40" or "40" as 40.
const parseTiter = (raw: string): number => {
  const match = raw.trim().match(/^(?:<?\s*1\s*[/:]\s*)?(\d+)$/);
  return match ? Number(match[1]) : NaN;
};

const TiterInput: React.FC<{
  value: number;
  onChange: (next: number) => void;
  className?: string;
}> = ({ value, onChange, className }) => {
  const [draft, setDraft] = useState(`1/${value}`);

  useEffect(() => {
    // Keep text that is not a dilution on screen, so it can be corrected.
    if (Number.isFinite(value)) setDraft(`1/${value}`);
  }, [value]);

  const commit = () => {
    const next = parseTiter(draft);
    onChange(next);
    if (Number.isFinite(next)) setDraft(`1/${next}`);
  };

  return (
    <input
      type="text"
      aria-label="Normal below"
      className={className}
      value={draft}
      placeholder="1/40"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
};

export default TiterInput;
