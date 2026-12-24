import type { Profile } from "../types";
import Avatar from "./Avatar";

export default function ProfilePage({ profile, error }: { profile: Profile | null; error: string }) {
  if (error) return <p role="alert" className="m-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 sm:m-8">{error}</p>;
  if (!profile) return <p role="status" className="p-4 text-sm text-gray-600 sm:p-8">Loading your profile…</p>;

  const title = profile.name || profile.username || "";
  const details = profile.role === "admin"
    ? [["Name", profile.name], ["Username", profile.username]]
    : [
        ["Date of birth", profile.date_of_birth],
        ["Gender", profile.gender],
        ["Phone number", profile.phone_number],
        ["Insurance company", profile.insurance_company_name],
      ];

  return (
    <div className="mx-auto w-full max-w-2xl p-4 sm:p-8">
      <div className="mb-8 flex items-center gap-4">
        <Avatar name={title} className="h-16 w-16 text-2xl" />
        <h1 dir="auto" className="min-w-0 break-words text-3xl font-semibold">{title}</h1>
      </div>
      <h2 className="mb-3 text-xl font-semibold">My details</h2>
      <dl className="rounded-sm border px-4 shadow-lg shadow-blue-200 sm:px-6">
        {details.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-gray-200 py-4 last:border-b-0">
            <dt className="text-gray-600">{label}</dt>
            <dd dir="auto" className="min-w-0 break-words font-medium text-gray-900">
              {label === "Phone number" && value ? <span dir="ltr">{value}</span> : value || "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
