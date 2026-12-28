import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { xlsxResponse, todayStamp } from "@/lib/export";
import { dealStatusLabel, fullName } from "@/lib/format";
import { parseDealRange } from "@/lib/deal-range";
import { features } from "@/lib/brand";
import { leadUnit } from "@/lib/leads";

export async function GET(request: Request) {
  await requireUser();

  const { searchParams } = new URL(request.url);
  const range = parseDealRange({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    by: searchParams.get("by") ?? undefined,
  });

  // unit: "leads" = everything found for a sister company; "raise" or a company code narrows to that.
  const leads = features.leadRouting();
  const unit = leads ? (searchParams.get("unit") ?? "") : "";
  const unitWhere =
    unit === "leads" ? { leadFor: { not: null } } : unit === "raise" ? { leadFor: null } : leadUnit(unit) ? { leadFor: unit } : {};

  const deals = await prisma.deal.findMany({
    where: { ...range.where, ...unitWhere },
    include: {
      stage: { select: { name: true } },
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true, email: true, phone: true } },
      owner: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const rows = deals.map((deal) => ({
    Başlık: deal.title,
    Tutar: deal.amount,
    "Para Birimi": deal.currency,
    Durum: dealStatusLabel(deal.status),
    Aşama: deal.stage.name,
    Firma: deal.company?.name ?? "",
    Kişi: deal.contact ? fullName(deal.contact.firstName, deal.contact.lastName) : "",
    ...(leads
      ? {
          "Kişi e-posta": deal.contact?.email ?? "",
          "Kişi telefon": deal.contact?.phone ?? "",
          "İlgili şirket": leadUnit(deal.leadFor)?.label ?? "RAISE",
          "Lead durumu": deal.leadFor ? (deal.leadSentAt ? "İletildi" : "İletilecek") : "",
          Notlar: deal.notes ?? "",
        }
      : {}),
    Sahip: deal.owner.name,
    "Kayıp nedeni": deal.lostReason ?? "",
    "Kapanış tarihi": deal.closedAt ? deal.closedAt.toISOString().slice(0, 10) : "",
    Oluşturulma: deal.createdAt.toISOString().slice(0, 10),
    "Son güncelleme": deal.updatedAt.toISOString().slice(0, 10),
  }));

  return xlsxResponse(`${unit === "leads" ? "lead-listesi" : "firsatlar"}-${todayStamp()}.xlsx`, "Fırsatlar", rows);
}
