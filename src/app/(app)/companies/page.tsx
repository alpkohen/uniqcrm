import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PAGE_SIZE } from "@/lib/constants";
import { buildCompanyWhere } from "@/lib/company-filters";
import { features } from "@/lib/brand";
import { companySources } from "@/lib/source";
import { PageHeader, Pagination, EmptyState } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { CompanyOwnerSelect } from "@/components/owner-select";
import { cn } from "cn";

const SORTS = ["name", "sector", "city", "contacts", "owner"] as const;
type SortKey = (typeof SORTS)[number];

// Every column header sorts; ties fall back to the company name so the order is stable across pages.
function orderByFor(sort: SortKey, dir: "asc" | "desc"): Prisma.CompanyOrderByWithRelationInput[] {
  const byName = { name: "asc" as const };
  switch (sort) {
    case "sector":
      return [{ sector: { sort: dir, nulls: "last" } }, byName];
    case "city":
      return [{ city: { sort: dir, nulls: "last" } }, byName];
    case "contacts":
      return [{ contacts: { _count: dir } }, byName];
    case "owner":
      return [{ owner: { name: dir } }, byName];
    default:
      return [{ name: dir }];
  }
}

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; page?: string; sort?: string; dir?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const sort: SortKey = (SORTS as readonly string[]).includes(params.sort ?? "") ? (params.sort as SortKey) : "name";
  const dir = params.dir === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const asSource = features.tagsAsSource();
  const tag = asSource ? (params.tag ?? "") : "";
  const where = await buildCompanyWhere(query, tag);

  const [total, companies, users, tags] = await Promise.all([
    prisma.company.count({ where }),
    prisma.company.findMany({
      where,
      include: {
        owner: { select: { name: true } },
        _count: { select: { contacts: true, deals: true } },
      },
      orderBy: orderByFor(sort, dir),
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    asSource ? prisma.tag.findMany({ orderBy: { name: "asc" } }) : [],
  ]);

  const sources = asSource ? await companySources(companies.map((company) => company.id)) : null;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const exportQuery = new URLSearchParams();
  if (query) exportQuery.set("q", query);
  if (tag) exportQuery.set("tag", tag);
  // Sorting is kept when paging and searching, not sent to the export.
  const listQuery = new URLSearchParams(exportQuery);
  if (sort !== "name") listQuery.set("sort", sort);
  if (dir !== "asc") listQuery.set("dir", dir);

  const sortHeader = (key: SortKey, label: string) => {
    const active = sort === key;
    const nextDir = active && dir === "asc" ? "desc" : "asc";
    const q = new URLSearchParams(exportQuery);
    if (key !== "name") q.set("sort", key);
    if (nextDir !== "asc") q.set("dir", nextDir);
    const href = q.toString() ? `/companies?${q.toString()}` : "/companies";
    return (
      <th className="px-4 py-3 font-medium">
        <Link href={href} className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}>
          {label}
          {active ? dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : null}
        </Link>
      </th>
    );
  };

  return (
    <div>
      <PageHeader
        title="Firmalar"
        description="Kurumsal hesaplar ve bağlı kişiler."
        actions={
          <>
            <Button
              render={<a href={`/api/companies/export?${exportQuery.toString()}`} />}
              variant="outline"
              nativeButton={false}
            >
              Dışa aktar
            </Button>
            <Button render={<Link href="/companies/new" />} nativeButton={false}>Yeni firma</Button>
          </>
        }
      />
      <form className="mb-4 flex gap-2">
        {sort !== "name" ? <input type="hidden" name="sort" value={sort} /> : null}
        {dir !== "asc" ? <input type="hidden" name="dir" value={dir} /> : null}
        <input name="q" defaultValue={query} placeholder={asSource ? "Firma, sektör, kaynak…" : "Firma, şehir, sektör…"} className="field-input max-w-sm" />
        {asSource ? (
          <select name="tag" defaultValue={tag} className="field-select max-w-52" aria-label="Kaynak">
            <option value="">Tüm kaynaklar</option>
            {tags.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        ) : null}
        <Button type="submit" variant="outline">
          Ara
        </Button>
      </form>
      {companies.length === 0 ? (
        <EmptyState title="Firma yok" description="Yeni bir hesap ekleyin veya CSV ile kişi aktarırken firma adı kullanın." />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-muted-foreground">
              <tr>
                {sortHeader("name", "Firma")}
                {sortHeader("sector", "Sektör")}
                {asSource ? <th className="px-4 py-3 font-medium">Kaynak</th> : sortHeader("city", "Şehir")}
                {sortHeader("contacts", "Kişiler")}
                {sortHeader("owner", "Sahip")}
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/companies/${company.id}`} className="font-medium hover:underline">
                      {company.name}
                    </Link>
                    {company.website ? (
                      <p className="text-xs text-muted-foreground">{company.website}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{company.sector ?? "—"}</td>
                  <td className="px-4 py-3">{sources ? (sources.get(company.id)?.join(", ") ?? "—") : (company.city ?? "—")}</td>
                  <td className="px-4 py-3">{company._count.contacts}</td>
                  <td className="px-4 py-1.5">
                    <CompanyOwnerSelect companyId={company.id} companyName={company.name} ownerId={company.ownerId} users={users} />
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
          const nextQuery = new URLSearchParams(listQuery);
          nextQuery.set("page", String(next));
          return `/companies?${nextQuery.toString()}`;
        }}
      />
    </div>
  );
}
