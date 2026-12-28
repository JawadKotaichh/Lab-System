import type { NV } from "../types";
import { limitText } from "../renderNormalValue";

// What is written in the normal value box: the description, and the limit if it is wanted.
const NormalValueText: React.FC<{
  value: NV;
  onChange: (patch: { description?: string; show_limit?: boolean }) => void;
}> = ({ value, onChange }) => {
  const limit = limitText(value);
  // Values saved before this choice existed write their limit.
  const showLimit = !("show_limit" in value) || value.show_limit !== false;

  return (
    <>
      <label className="flex items-start gap-2">
        <span className="text-sm w-28">Description</span>
        <textarea
          className="min-w-0 flex-1 border rounded px-2 py-1"
          rows={3}
          value={value.description ?? ""}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="(optional)"
        />
      </label>
      {limit && (
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showLimit}
            onChange={(e) => onChange({ show_limit: e.target.checked })}
          />
          Write the limit ({limit}) in the normal value box
        </label>
      )}
      {limit && !showLimit && !value.description?.trim() && (
        <p className="text-sm text-gray-600">Nothing will be written here. Add a description or tick the box.</p>
      )}
    </>
  );
};

export default NormalValueText;
