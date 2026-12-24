import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, User } from "lucide-react";
import Avatar from "./Avatar";

const itemStyle = "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-lg font-medium text-blue-700 hover:bg-blue-600 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer";

export default function ProfileMenu({ name, onLogout }: { name: string; onLogout: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  useEffect(() => setIsOpen(false), [location.key]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener("pointerdown", closeOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={name ? `Account menu, ${name}` : "Account menu"}
        aria-expanded={isOpen}
        aria-controls="account-menu"
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex min-h-11 max-w-60 items-center gap-2 rounded-lg border border-blue-200 bg-white py-1 pl-1.5 pr-3 text-lg font-medium text-gray-900 transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
      >
        <Avatar name={name} />
        <span dir="auto" className="truncate">{name}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <div id="account-menu" hidden={!isOpen} className="absolute right-0 top-14 z-[1000] w-48 rounded-md bg-white shadow-lg">
        <Link to="/my-profile" className={itemStyle}>
          <User className="h-5 w-5" aria-hidden="true" />
          My profile
        </Link>
        <button type="button" onClick={onLogout} className={itemStyle}>
          <LogOut className="h-5 w-5" aria-hidden="true" />
          Logout
        </button>
      </div>
    </div>
  );
}
