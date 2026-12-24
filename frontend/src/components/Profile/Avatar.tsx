import { User } from "lucide-react";

export default function Avatar({ name, className = "h-9 w-9 text-sm" }: { name: string; className?: string }) {
  const letters = name.trim().split(/\s+/).map((word) => Array.from(word)[0] ?? "").filter((letter) => /\p{L}/u.test(letter));
  // The invisible separator stops two Arabic letters from joining into one shape.
  const initials = letters.length > 1 ? `${letters[0]}\u200c${letters[letters.length - 1]}` : letters[0];
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold uppercase text-blue-700 ${className}`}>
      {initials ?? <User className="h-1/2 w-1/2" />}
    </span>
  );
}
