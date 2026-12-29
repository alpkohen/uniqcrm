import { requireUser } from "@/lib/session";
import { features } from "@/lib/brand";
import { xlsxResponse, todayStamp } from "@/lib/export";
import { companySources } from "@/lib/source";
import { attachTraining, filterRows, loadCompanyRows, parseCompanyFilters, sortRows } from "@/lib/company-analysis";

export async function GET(request: Request) {
  await requireUser();

  const { searchParams } = new URL(request.url);
  const filters = parseCompanyFilters(Object.fromEntries(searchParams));
  const all = await loadCompanyRows();
  if (features.trainingHistory()) await attachTraining(all);
  const selected = sortRows(filterRows(all, filters), filters);
  const sources = features.tagsAsSource() ? await companySources(selected.map((row) => row.id)) : null;
  const rows = selected.map((row) => ({
    Firma: row.name,
    "RAISE hedefi": row.raiseTarget ? "Evet" : "",
    Sektör: row.sector ?? "",
    ...(sources ? { Kaynak: sources.get(row.id) ?? "" } : { Şehir: row.city ?? "" }),
    "Kişi sayısı": row.contacts,
    "Açık fırsat": row.openDeals,
    "Kazanılan fırsat": row.wonDeals,
    "Kazanılan tutar (TL)": row.wonAmount,
    "Kaybedilen fırsat": row.lostDeals,
    "Eğitim günü (toplam)": row.training?.days ?? 0,
    "İlk eğitim yılı": row.training?.firstYear ?? "",
    "Son eğitim yılı": row.training?.lastYear ?? "",
    "Web sitesi": row.hasWebsite ? "Var" : "",
    Telefon: row.hasPhone ? "Var" : "",
    "Olası mükerrer": row.dupCount > 1 ? "Evet" : "",
    Sahip: row.owner,
    Eklenme: row.createdAt.toISOString().slice(0, 10),
  }));

  return xlsxResponse(`firma-analizi-${todayStamp()}.xlsx`, "Firma Analizi", rows);
}
