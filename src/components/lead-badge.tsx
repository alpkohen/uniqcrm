import { leadUnit } from "@/lib/leads";

export function LeadBadge({ leadFor, sentAt }: { leadFor?: string | null; sentAt?: Date | null }) {
  const unit = leadUnit(leadFor);
  if (!unit) return null;
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${unit.badge}`}>
      {unit.label} lead’i · {sentAt ? "iletildi" : "iletilecek"}
    </span>
  );
}
