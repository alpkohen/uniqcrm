import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { fullName } from "@/lib/format";
import { getMailOptOutKey, isMailOptOut } from "@/lib/mail-optout";
import { xlsxResponse, todayStamp } from "@/lib/export";
import { features } from "@/lib/brand";
import { sourceText } from "@/lib/source";
import { buildPeopleWhere, loadSnapshot, needsTitleFilter, parsePeopleFilters } from "@/lib/people";
import { classifyTitle, deptMeta, levelMeta } from "@/lib/title-groups";

export async function GET(request: Request) {
  await requireUser();

  const { searchParams } = new URL(request.url);
  const filters = parsePeopleFilters(Object.fromEntries(searchParams));

  const snapshot = needsTitleFilter(filters) ? await loadSnapshot() : null;
  const contacts = await prisma.contact.findMany({
    where: await buildPeopleWhere(filters, snapshot),
    include: {
      company: { select: { name: true, sector: true } },
      tags: { include: { tag: { select: { name: true } } } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const optOutKey = await getMailOptOutKey();
  const asSource = features.tagsAsSource();
  const rows = contacts.map((contact) => {
    const cls = classifyTitle(contact.title);
    return {
      Ad: fullName(contact.firstName, contact.lastName),
      Ünvan: contact.title ?? "",
      "Unvan grubu": levelMeta(cls.level).label,
      Bölüm: deptMeta(cls.dept).label,
      "E-posta": contact.email ?? "",
      Telefon: contact.phone ?? "",
      Firma: contact.company?.name ?? "",
      Sektör: contact.company?.sector ?? "",
      ...(asSource ? { Kaynak: sourceText(contact.tags.map(({ tag: item }) => item.name)) } : { Şehir: contact.city ?? "" }),
      ...(asSource ? {} : { Etiketler: contact.tags.map(({ tag: item }) => item.name).join(", ") }),
      "Mail almak istemiyor": isMailOptOut(contact.customData, optOutKey) ? "Evet" : "",
    };
  });

  return xlsxResponse(`kisi-analizi-${todayStamp()}.xlsx`, "Kişi Analizi", rows);
}
