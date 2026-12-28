// A RAISE salesperson can turn up work for a sister company. A deal then carries which company it is for
// (`leadFor`, empty = RAISE itself) and when it was passed on (`leadSentAt`, empty = still to be sent).
export const LEAD_UNITS = [
  { value: "UNIQ", label: "UNIQ", badge: "bg-emerald-100 text-emerald-800" },
  { value: "PEAK", label: "Peak", badge: "bg-sky-100 text-sky-800" },
] as const;

export function leadUnit(value: string | null | undefined) {
  return LEAD_UNITS.find((unit) => unit.value === value) ?? null;
}

// Forms without the field (UNIQ CRM) leave the deal's lead data alone.
export function leadFromForm(formData: FormData, sentBefore: Date | null = null) {
  if (!formData.has("leadFor")) return {};
  const leadFor = leadUnit(String(formData.get("leadFor")))?.value ?? null;
  const sent = leadFor !== null && formData.get("leadStatus") === "sent";
  return { leadFor, leadSentAt: sent ? (sentBefore ?? new Date()) : null };
}
