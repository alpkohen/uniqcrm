import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, formatDateTime, formatFileSize, formatTry, fullName } from "@/lib/format";
import { LOST_REASONS } from "@/lib/constants";
import { features } from "@/lib/brand";
import { LEAD_UNITS } from "@/lib/leads";
import { LeadBadge } from "@/components/lead-badge";
import { PageHeader } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { SearchSelect } from "@/components/search-select";
import { SubmitButton, ToastForm } from "@/components/toast-form";
import {
  deleteDeal,
  deleteDealAttachment,
  updateDeal,
  uploadDealAttachment,
} from "@/actions/deals";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const deal = await prisma.deal.findUnique({
    where: { id },
    include: {
      stage: true,
      pipeline: { include: { stages: { orderBy: { sortOrder: "asc" } } } },
      company: true,
      contact: true,
      owner: true,
      attachments: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!deal) notFound();

  const users = await prisma.user.findMany({ orderBy: { name: "asc" } });

  const update = updateDeal.bind(null, deal.id);
  const remove = deleteDeal.bind(null, deal.id);
  const upload = uploadDealAttachment.bind(null, deal.id);

  return (
    <div>
      <PageHeader
        title={deal.title}
        description={`${deal.stage.name} · ${formatTry(deal.amount)}${deal.closedAt ? ` · kapanış ${formatDate(deal.closedAt)}` : ""}${deal.lostReason ? ` · ${deal.lostReason}` : ""}`}
        actions={
          <>
            <Button render={<Link href="/deals" />} nativeButton={false} variant="outline">
              Fırsatlara dön
            </Button>
            <form action={remove}>
              <Button type="submit" variant="destructive">
                Sil
              </Button>
            </form>
          </>
        }
      />

      {deal.leadFor ? (
        <p className="-mt-3 mb-4">
          <LeadBadge leadFor={deal.leadFor} sentAt={deal.leadSentAt} />
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <ToastForm action={update} successMessage="Fırsat güncellendi." className="grid gap-3 rounded-xl border bg-card p-5">
          <h2 className="mb-1 text-sm font-medium text-muted-foreground">Fırsat</h2>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Başlık</span>
            <input name="title" required defaultValue={deal.title} className="field-input" />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Tutar (TRY)</span>
            <input
              name="amount"
              type="number"
              min="0"
              defaultValue={deal.amount}
              className="field-input"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Aşama</span>
            <select name="stageId" defaultValue={deal.stageId} className="field-select">
              {deal.pipeline.stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Kayıp nedeni</span>
            <select name="lostReason" defaultValue={deal.lostReason ?? ""} className="field-select">
              <option value="">— (Kaybedildi aşamasında zorunlu)</option>
              {LOST_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
              {deal.lostReason && !(LOST_REASONS as readonly string[]).includes(deal.lostReason) ? (
                <option value={deal.lostReason}>{deal.lostReason}</option>
              ) : null}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Firma</span>
            <SearchSelect
              name="companyId"
              searchUrl="/api/companies/search"
              placeholder="Firma ara..."
              defaultValue={deal.company ? { id: deal.company.id, label: deal.company.name } : null}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Kişi</span>
            <SearchSelect
              name="contactId"
              searchUrl="/api/contacts/search"
              placeholder="Kişi ara..."
              defaultValue={
                deal.contact
                  ? { id: deal.contact.id, label: fullName(deal.contact.firstName, deal.contact.lastName) }
                  : null
              }
            />
          </label>
          {features.leadRouting() ? (
            <>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">İlgili şirket</span>
            <select name="leadFor" defaultValue={deal.leadFor ?? ""} className="field-select">
              <option value="">RAISE (kendi satışımız)</option>
              {LEAD_UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label} için lead
                </option>
              ))}
            </select>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Lead durumu (UNIQ / Peak için)</span>
                <select name="leadStatus" defaultValue={deal.leadSentAt ? "sent" : "pending"} className="field-select">
                  <option value="pending">İletilecek</option>
                  <option value="sent">İletildi</option>
                </select>
              </label>
            </>
          ) : null}
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Sahip</span>
            <select name="ownerId" defaultValue={deal.ownerId} className="field-select">
              {users.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Notlar</span>
            <textarea
              name="notes"
              defaultValue={deal.notes ?? ""}
              placeholder="Görüşme notları, kayıp nedeni detayı, sonraki adımlar…"
              className="field-textarea min-h-32"
            />
          </label>
          <div className="mt-2">
            <SubmitButton>Güncelle</SubmitButton>
          </div>
        </ToastForm>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            Dosyalar (teklif, sözleşme vb.)
          </h2>
          <form action={upload} className="flex flex-wrap items-center gap-2">
            <input
              name="file"
              type="file"
              required
              accept=".pdf,.doc,.docx"
              className="field-input h-9 flex-1"
            />
            <Button type="submit" variant="outline">
              Yükle
            </Button>
          </form>
          <div className="mt-4 divide-y">
            {deal.attachments.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Henüz dosya yok.</p>
            ) : (
              deal.attachments.map((attachment) => {
                const remove = deleteDealAttachment.bind(null, attachment.id);
                return (
                  <div key={attachment.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <a
                        href={`/api/deal-attachments/${attachment.id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {attachment.fileName}
                      </a>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatFileSize(attachment.fileSize)} · {attachment.uploadedBy.name} ·{" "}
                        {formatDateTime(attachment.createdAt)}
                      </p>
                    </div>
                    <form action={remove}>
                      <Button type="submit" size="sm" variant="ghost">
                        Sil
                      </Button>
                    </form>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
