import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Globe, Mail, MapPin, Pencil, Phone, Plus, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, formatTry, fullName } from "@/lib/format";
import { listDistinctSectors } from "@/lib/sectors";
import { DECISION_LEVELS, classifyTitle, levelMeta } from "@/lib/title-groups";
import { Button } from "@/components/ui/button";
import { deleteCompany, updateCompany } from "@/actions/companies";
import { createDeal } from "@/actions/deals";
import { SubmitButton, ToastForm } from "@/components/toast-form";
import { SectorSelect } from "@/components/sector-select";
import { ConfirmDeleteForm } from "@/components/confirm-delete-form";
import { cn } from "cn";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-base font-semibold tabular-nums">{value}</p>
      {sub ? <p className="truncate text-[11px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function websiteHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export default async function CompanyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ duzenle?: string }>;
}) {
  const { id } = await params;
  // "Düzenle" in the header links to ?duzenle=1, which opens the edit panel.
  const editOpen = Boolean((await searchParams).duzenle);
  const [currentUser, company, users, sectors, pipeline] = await Promise.all([
    requireUser(),
    prisma.company.findUnique({
      where: { id },
      include: {
        owner: true,
        contacts: { orderBy: [{ lastName: "asc" }, { firstName: "asc" }] },
        deals: { include: { stage: true, contact: { select: { firstName: true, lastName: true } } }, orderBy: { updatedAt: "desc" } },
      },
    }),
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    listDistinctSectors(),
    prisma.pipeline.findFirst({ include: { stages: { orderBy: { sortOrder: "asc" } } } }),
  ]);
  if (!company) notFound();
  const update = updateCompany.bind(null, company.id);
  const remove = deleteCompany.bind(null, company.id);

  // Decision makers first, then everyone else; both groups alphabetical (the query order).
  const people = company.contacts.map((c) => ({ ...c, cls: classifyTitle(c.title) }));
  const decisionCount = people.filter((p) => DECISION_LEVELS.has(p.cls.level)).length;
  people.sort((a, b) => Number(DECISION_LEVELS.has(b.cls.level)) - Number(DECISION_LEVELS.has(a.cls.level)));

  const openDeals = company.deals.filter((d) => d.status === "OPEN");
  const wonDeals = company.deals.filter((d) => d.status === "WON");
  const openAmount = openDeals.reduce((s, d) => s + d.amount, 0);
  const wonAmount = wonDeals.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="grid gap-5">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href="/companies" className="text-xs text-muted-foreground hover:underline">
            ← Firmalar
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{company.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            {company.sector ? (
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-950/40 dark:text-teal-300">
                {company.sector}
              </span>
            ) : null}
            {company.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {company.city}
              </span>
            ) : null}
            {company.website ? (
              <a href={websiteHref(company.website)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
                <Globe className="size-3.5" />
                {company.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
              </a>
            ) : null}
            {company.phone ? (
              <a href={`tel:${company.phone}`} className="inline-flex items-center gap-1 hover:text-foreground">
                <Phone className="size-3.5" />
                {company.phone}
              </a>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3.5" />
              {company.owner.name}
            </span>
          </div>
        </div>
        <Button render={<Link href={`/companies/${company.id}?duzenle=1#duzenle`} scroll={false} />} variant="outline" size="sm" nativeButton={false}>
          <Pencil />
          Düzenle
        </Button>
      </header>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Kişi" value={String(company.contacts.length)} sub={`${decisionCount} karar verici`} />
        <Stat label="Açık fırsat" value={String(openDeals.length)} sub={openAmount > 0 ? formatTry(openAmount) : undefined} />
        <Stat label="Kazanılan" value={String(wonDeals.length)} sub={wonAmount > 0 ? formatTry(wonAmount) : undefined} />
        <Stat label="Eklenme" value={formatDate(company.createdAt)} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          {/* Deals */}
          <section className="rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-medium">Fırsatlar</h2>
              <span className="text-xs text-muted-foreground">{company.deals.length}</span>
            </div>
            {company.deals.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">Henüz fırsat yok.</p>
            ) : (
              <ul className="divide-y">
                {company.deals.map((deal) => (
                  <li key={deal.id}>
                    <Link href={`/deals/${deal.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{deal.title}</span>
                        {deal.contact ? (
                          <span className="block text-xs text-muted-foreground">{fullName(deal.contact.firstName, deal.contact.lastName)}</span>
                        ) : null}
                      </span>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: `${deal.stage.color}1f`, color: deal.stage.color }}
                      >
                        {deal.stage.name}
                      </span>
                      <span className="w-24 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                        {deal.amount > 0 ? formatTry(deal.amount) : "—"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {pipeline ? (
              <details className="group border-t">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">
                  <Plus className="size-4" />
                  Fırsat ekle
                  <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
                </summary>
                <form action={createDeal} className="grid gap-3 px-4 pb-4">
                  <input type="hidden" name="pipelineId" value={pipeline.id} />
                  <input type="hidden" name="companyId" value={company.id} />
                  <input name="title" required className="field-input" placeholder="Fırsat başlığı" aria-label="Başlık" />
                  <div className="grid gap-3 sm:grid-cols-4">
                    <label className="grid gap-1 text-xs text-muted-foreground">
                      Tutar (TRY)
                      <input name="amount" type="number" min="0" defaultValue={0} className="field-input" />
                    </label>
                    <label className="grid gap-1 text-xs text-muted-foreground">
                      Aşama
                      <select name="stageId" className="field-select" defaultValue={pipeline.stages[0]?.id}>
                        {pipeline.stages.map((stage) => (
                          <option key={stage.id} value={stage.id}>
                            {stage.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs text-muted-foreground">
                      Kişi
                      <select name="contactId" className="field-select" defaultValue="">
                        <option value="">—</option>
                        {company.contacts.map((contact) => (
                          <option key={contact.id} value={contact.id}>
                            {fullName(contact.firstName, contact.lastName)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs text-muted-foreground">
                      Sahip
                      <select name="ownerId" defaultValue={currentUser.id} className="field-select">
                        {users.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div>
                    <Button type="submit" size="sm">
                      Ekle
                    </Button>
                  </div>
                </form>
              </details>
            ) : null}
          </section>

          {/* People */}
          <section className="rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-medium">Kişiler</h2>
              <span className="text-xs text-muted-foreground">
                {company.contacts.length} kişi · karar vericiler üstte
              </span>
            </div>
            {people.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">Bağlı kişi yok.</p>
            ) : (
              <div className="max-h-[560px] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/60 text-left text-xs text-muted-foreground backdrop-blur">
                    <tr>
                      <th className="px-4 py-2 font-medium">Ad</th>
                      <th className="px-4 py-2 font-medium">Ünvan</th>
                      <th className="hidden px-4 py-2 font-medium md:table-cell">İletişim</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {people.map((p) => {
                      const level = levelMeta(p.cls.level);
                      return (
                        <tr key={p.id} className="hover:bg-muted/30">
                          <td className="px-4 py-2">
                            <Link href={`/contacts/${p.id}`} className="font-medium hover:underline">
                              {fullName(p.firstName, p.lastName)}
                            </Link>
                          </td>
                          <td className="px-4 py-2">
                            <span className="line-clamp-1 text-muted-foreground" title={p.title ?? undefined}>
                              {p.title ?? "—"}
                            </span>
                            {DECISION_LEVELS.has(p.cls.level) ? (
                              <span
                                className="mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                                style={{ backgroundColor: `${level.color}1a`, color: level.color }}
                              >
                                {level.label}
                              </span>
                            ) : null}
                          </td>
                          <td className="hidden px-4 py-2 md:table-cell">
                            <div className="flex items-center gap-3 text-muted-foreground">
                              {p.email ? (
                                <a href={`mailto:${p.email}`} title={p.email} className="hover:text-foreground">
                                  <Mail className="size-4" />
                                </a>
                              ) : null}
                              {p.phone ? (
                                <a href={`tel:${p.phone}`} title={p.phone} className="hover:text-foreground">
                                  <Phone className="size-4" />
                                </a>
                              ) : null}
                              {!p.email && !p.phone ? <span className="text-xs">—</span> : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Side: notes + edit */}
        <aside className="grid gap-5">
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-2 text-sm font-medium">Notlar</h2>
            {company.notes ? (
              <p className="text-sm whitespace-pre-wrap text-muted-foreground">{company.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Not yok. “Bilgileri düzenle”den ekleyebilirsiniz.</p>
            )}
          </section>

          <details id="duzenle" open={editOpen} className={cn("group rounded-xl border bg-card", editOpen && "ring-1 ring-primary/20")}>
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-3 text-sm font-medium">
              <Pencil className="size-4 text-muted-foreground" />
              Bilgileri düzenle
              <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <ToastForm action={update} successMessage="Firma güncellendi." className="grid gap-3 border-t px-4 py-4">
              <label className="grid gap-1 text-xs text-muted-foreground">
                Firma adı
                <input name="name" required defaultValue={company.name} className="field-input" />
              </label>
              <label className="grid gap-1 text-xs text-muted-foreground">
                Sektör
                <SectorSelect sectors={sectors} defaultValue={company.sector} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Şehir
                  <input name="city" defaultValue={company.city ?? ""} className="field-input" />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Telefon
                  <input name="phone" defaultValue={company.phone ?? ""} className="field-input" />
                </label>
              </div>
              <label className="grid gap-1 text-xs text-muted-foreground">
                Web
                <input name="website" defaultValue={company.website ?? ""} className="field-input" />
              </label>
              <label className="grid gap-1 text-xs text-muted-foreground">
                Sahip
                <select name="ownerId" defaultValue={company.ownerId} className="field-select">
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs text-muted-foreground">
                Notlar
                <textarea name="notes" defaultValue={company.notes ?? ""} className="field-textarea" />
              </label>
              <div>
                <SubmitButton>Kaydet</SubmitButton>
              </div>
            </ToastForm>
            <div className="border-t px-4 py-3">
              <ConfirmDeleteForm
                action={remove}
                label="Firmayı sil"
                confirmMessage={`“${company.name}” silinsin mi? Bu geri alınamaz. Bağlı kişiler ve fırsatlar silinmez, firmasız kalır.`}
              />
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}
