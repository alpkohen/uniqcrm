import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { brandKey, features } from "@/lib/brand";
import { PAGE_SIZE } from "@/lib/constants";
import { fullName } from "@/lib/format";
import { buildContactWhere, parseMailFilter } from "@/lib/contact-filters";
import { getMailOptOutKey, isMailOptOut } from "@/lib/mail-optout";
import { PageHeader, Pagination, EmptyState } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; owner?: string; mail?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const tag = params.tag ?? "";
  const owner = params.owner ?? "";
  const mail = parseMailFilter(params.mail);
  const page = Math.max(1, Number(params.page ?? 1) || 1);

  const where = await buildContactWhere({ q, tag, owner, mail });

  // All four queries are independent of each other, so they run in a single
  // batch — this used to be two sequential Promise.all round trips (tags+users,
  // then count+contacts), which doubled the DB latency on every page load.
  const [optOutKey, tags, users, total, contacts] = await Promise.all([
    getMailOptOutKey(),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    prisma.contact.count({ where }),
    prisma.contact.findMany({
      where,
      include: {
        company: { select: { id: true, name: true } },
        tags: { include: { tag: { select: { id: true, name: true } } } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  const asSource = features.tagsAsSource();
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (tag) query.set("tag", tag);
  if (owner) query.set("owner", owner);
  if (mail) query.set("mail", mail);

  return (
    <div>
      <PageHeader
        title="Kişiler"
        description={`${total.toLocaleString("tr-TR")} kayıt${brandKey() === "raise" ? "" : " · arama ve sayfalama ~20.000 kişi için tasarlandı."}`}
        actions={
          <>
            <Button
              render={<a href={`/api/contacts/export?${query.toString()}`} />}
              variant="outline"
              nativeButton={false}
            >
              Dışa aktar
            </Button>
            <Button render={<Link href="/contacts/new" />} nativeButton={false}>Yeni kişi</Button>
          </>
        }
      />

      <form className="mb-4 grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={q}
          placeholder={features.tagsAsSource() ? "Ad, e-posta, unvan, firma, kaynak…" : "Ad, e-posta, unvan, firma…"}
          className="field-input sm:col-span-2"
        />
        <select name="tag" defaultValue={tag} className="field-select">
          <option value="">{asSource ? "Tüm kaynaklar" : "Tüm etiketler"}</option>
          {tags.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <select name="owner" defaultValue={owner} className="field-select">
          <option value="">Tüm sahipler</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>
        <select name="mail" defaultValue={mail} className="field-select">
          <option value="">Mail tercihi: tümü</option>
          <option value="optout">Mail almak istemeyenler</option>
          <option value="ok">Mail atılabilecekler</option>
        </select>
        <div className="sm:col-span-4">
          <Button type="submit" variant="outline" size="sm">
            Filtrele
          </Button>
        </div>
      </form>

      {contacts.length === 0 ? (
        <EmptyState
          title="Kişi bulunamadı"
          description={brandKey() === "raise" ? "Aramayı değiştirin ya da yeni kişi ekleyin." : "Aramayı değiştirin veya Nimble dışa aktarımını Ayarlar > İçe aktar’dan yükleyin."}
          action={
            <Button render={<Link href="/contacts/new" />} variant="outline" nativeButton={false}>
              Kişi ekle
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Kişi</th>
                <th className="px-4 py-3 font-medium">Ünvan</th>
                <th className="px-4 py-3 font-medium">Firma</th>
                <th className="px-4 py-3 font-medium">{asSource ? "Kaynak" : "Etiketler"}</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/contacts/${contact.id}`} className="font-medium hover:underline">
                      {fullName(contact.firstName, contact.lastName)}
                    </Link>
                    <p className="text-xs text-muted-foreground">{contact.email ?? "—"}</p>
                    {isMailOptOut(contact.customData, optOutKey) ? (
                      <span className="mt-1 inline-block rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                        Mail almak istemiyor
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{contact.title ?? "—"}</td>
                  <td className="px-4 py-3">
                    {contact.company ? (
                      <Link href={`/companies/${contact.company.id}`} className="hover:underline">
                        {contact.company.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {asSource && contact.tags.length === 0 ? "—" : null}
                      {contact.tags.map(({ tag: item }) => (
                        <Badge key={item.id} variant="secondary">
                          {item.name}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(next) => {
          const nextQuery = new URLSearchParams(query);
          nextQuery.set("page", String(next));
          return `/contacts?${nextQuery.toString()}`;
        }}
      />
    </div>
  );
}
