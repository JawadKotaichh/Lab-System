import { useRef, useState } from "react";

// Runs one save at a time, so a second click cannot save the same form twice.
export function useSaving() {
  const running = useRef(false);
  const [saving, setSaving] = useState(false);
  const run = async (save: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    try {
      await save();
    } finally {
      running.current = false;
      setSaving(false);
    }
  };
  return { saving, run };
}
