import { useState } from "react";
import { ClipboardPlus, LoaderCircle } from "lucide-react";

/** Stays off until the visit is saved, so a double click makes only one visit. */
export default function NewVisitButton({ onCreate }: { onCreate: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);

  const createVisit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onCreate();
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={createVisit}
      disabled={saving}
      aria-busy={saving || undefined}
      className="p-2 rounded-full hover:bg-blue-600 hover:text-white text-blue-600 cursor-pointer disabled:cursor-wait disabled:opacity-60"
      title="New Visit"
      aria-label="New visit"
    >
      {saving ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ClipboardPlus className="h-5 w-5" />}
    </button>
  );
}
