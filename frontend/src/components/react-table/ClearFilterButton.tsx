import { X } from "lucide-react";

export function ClearFilterButton({
  label,
  onClick,
  className = "",
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`p-1 text-gray-500 hover:text-gray-800 cursor-pointer ${className}`}
      onClick={onClick}
      aria-label={`Clear ${label} filter`}
      title="Clear filter"
    >
      <X className="w-4 h-4" />
    </button>
  );
}
