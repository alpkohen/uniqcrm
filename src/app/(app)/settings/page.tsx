import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { roleLabel } from "@/lib/format";
import { PageHeader } from "@/components/ui-helpers";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  createCustomField,
  createTag,
  deleteCustomField,
  deleteTag,
} from "@/actions/settings";
import { createUser, deleteUser, resetUserPassword, updateUserRole } from "@/actions/users";
import { clearSector, renameSector } from "@/actions/sectors";
import { ToastForm } from "@/components/toast-form";
import Link from "next/link";
import { ImportSections } from "@/components/import-sections";
import { features } from "@/lib/brand";

const TABS = [
  { key: "users", label: "Kullanıcılar" },
  { key: "tags", label: "Etiketler" },
  { key: "fields", label: "Alanlar" },
  { key: "sectors", label: "Sektörler" },
  { key: "import", label: "İçe aktar" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const tabbed = features.importInSettings();
  const requested = (await searchParams).tab;
  const tab = TABS.find((t) => t.key === requested)?.key ?? "users";
  // Without tabs every section is on one page, and importing has its own menu entry.
  const show = (key: (typeof TABS)[number]["key"]) => (tabbed ? tab === key : key !== "import");
  const isAdmin = user.role === "ADMIN";
  const [tags, fields, users, sectorGroups] = await Promise.all([
    prisma.tag.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { contacts: true } } } }),
    prisma.customField.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    prisma.company.groupBy({ by: ["sector"], where: { sector: { not: null } }, _count: { _all: true } }),
  ]);
  const sectors = sectorGroups
    .filter((g) => g.sector !== null && g.sector.trim() !== "")
    .map((g) => ({ name: g.sector as string, count: g._count._all }))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Ayarlar"
        description={tabbed ? "Kullanıcılar, etiketler, alanlar ve içe aktarma." : "Etiketler, kişi özel alanları ve kullanıcılar. E-posta entegrasyonu yok."}
      />

      {tabbed ? (
        <nav aria-label="Ayar bölümleri" className="-mt-4 flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5">
          {TABS.filter((t) => isAdmin || t.key !== "sectors").map((t) => (
            <Link
              key={t.key}
              href={`/settings?tab=${t.key}`}
              aria-current={tab === t.key ? "true" : undefined}
              className={
                tab === t.key
                  ? "rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
                  : "rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              }
            >
              {t.label}
            </Link>
          ))}
        </nav>
      ) : null}

      {show("users") ? (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-medium">Kullanıcılar</h2>
        <ul className="mt-4 divide-y">
          {users.map((item) => {
            const setRole = updateUserRole.bind(null, item.id);
            const resetPassword = resetUserPassword.bind(null, item.id);
            const remove = deleteUser.bind(null, item.id);
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.email}</p>
                </div>
                {isAdmin ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionForm action={setRole} className="flex flex-wrap items-center gap-1.5" successText="Rol güncellendi.">
                      <select name="role" defaultValue={item.role} className="field-select h-8 text-xs">
                        <option value="ADMIN">Yönetici</option>
                        <option value="MEMBER">Üye</option>
                      </select>
                      <Button type="submit" size="sm" variant="outline">
                        Kaydet
                      </Button>
                    </ActionForm>
                    <ActionForm action={resetPassword} className="flex flex-wrap items-center gap-1.5" successText="Şifre güncellendi.">
                      <input
                        name="password"
                        type="password"
                        placeholder="Yeni şifre"
                        minLength={8}
                        className="field-input h-8 w-32 text-xs"
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Şifre sıfırla
                      </Button>
                    </ActionForm>
                    <ActionForm action={remove} className="flex flex-wrap items-center gap-1.5" successText="Silindi.">
                      <Button type="submit" size="sm" variant="ghost">
                        Sil
                      </Button>
                    </ActionForm>
                  </div>
                ) : (
                  <Badge variant="secondary">{roleLabel(item.role)}</Badge>
                )}
              </li>
            );
          })}
        </ul>
        {isAdmin ? (
          <ActionForm
            action={createUser}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            successText="Kullanıcı eklendi."
          >
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Ad soyad</span>
              <input name="name" required className="field-input" />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">E-posta</span>
              <input name="email" type="email" required className="field-input" />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Şifre</span>
              <input name="password" type="password" required minLength={8} className="field-input" />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Rol</span>
              <select name="role" className="field-select" defaultValue="MEMBER">
                <option value="MEMBER">Üye</option>
                <option value="ADMIN">Yönetici</option>
              </select>
            </label>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit">Kullanıcı ekle</Button>
            </div>
          </ActionForm>
        ) : null}
      </section>
      ) : null}

      {isAdmin && show("sectors") ? (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-medium">Sektörler</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Firmalarda kullanılan sektörler. Hatalı ya da farklı yazılmış bir sektörü yeniden adlandırın; mevcut bir sektörün adını yazarsanız
            ikisi birleşir. “Temizle” o sektördeki firmaların sektörünü boşaltır.
          </p>
          <datalist id="settings-sectors">
            {sectors.map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>
          <ul className="mt-4 divide-y">
            {sectors.map((s) => (
              <li key={s.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <Link
                    href={`/company-analysis?sector=${encodeURIComponent(s.name)}`}
                    className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                  >
                    {s.count} firma · firmaları gör
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ToastForm
                    action={renameSector.bind(null, s.name)}
                    successMessage="Sektör güncellendi."
                    confirmMessage={`“${s.name}” sektörü ${s.count} firmada yeniden adlandırılacak. Devam edilsin mi?`}
                    className="flex items-center gap-1.5"
                  >
                    <input name="to" list="settings-sectors" placeholder="Yeni ad" className="field-input h-8 w-44 text-xs" />
                    <Button type="submit" size="sm" variant="outline">
                      Yeniden adlandır
                    </Button>
                  </ToastForm>
                  <ToastForm
                    action={clearSector.bind(null, s.name)}
                    successMessage="Sektör temizlendi."
                    confirmMessage={`“${s.name}” sektörü ${s.count} firmadan kaldırılacak (firmalar “Sektörü eksik” olur). Devam edilsin mi?`}
                    className="flex items-center"
                  >
                    <Button type="submit" size="sm" variant="ghost">
                      Temizle
                    </Button>
                  </ToastForm>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {show("tags") ? (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-medium">Etiketler / segmentler</h2>
        <ul className="mt-4 space-y-2">
          {tags.map((tag) => {
            const remove = deleteTag.bind(null, tag.id);
            return (
              <li key={tag.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: tag.color }} />
                  {tag.name}
                  <span className="text-xs text-muted-foreground">{tag._count.contacts} kişi</span>
                </span>
                <form action={remove}>
                  <Button type="submit" variant="ghost" size="sm">
                    Sil
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
        <form action={createTag} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Ad</span>
            <input name="name" required className="field-input w-48" />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Renk</span>
            <input name="color" type="color" defaultValue="#0f766e" className="h-8 w-12 rounded border" />
          </label>
          <Button type="submit">Etiket ekle</Button>
        </form>
      </section>
      ) : null}

      {show("fields") ? (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-medium">Kişi özel alanları</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Şema tüm kişilerde geçerlidir. Değerler kişi kartında tutulur.
        </p>
        <ul className="mt-4 space-y-2">
          {fields.map((field) => {
            const remove = deleteCustomField.bind(null, field.id);
            return (
              <li key={field.id} className="flex items-center justify-between text-sm">
                <span>
                  {field.label}{" "}
                  <span className="text-xs text-muted-foreground">
                    {field.key} · {field.type}
                  </span>
                </span>
                {isAdmin ? (
                  <form action={remove}>
                    <Button type="submit" variant="ghost" size="sm">
                      Sil
                    </Button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
        {isAdmin ? (
          <form action={createCustomField} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Etiket</span>
              <input name="label" required className="field-input" />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Tip</span>
              <select name="type" className="field-select" defaultValue="TEXT">
                <option value="TEXT">Metin</option>
                <option value="NUMBER">Sayı</option>
                <option value="DATE">Tarih</option>
                <option value="SELECT">Seçim</option>
                <option value="BOOLEAN">Evet / Hayır</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              <span className="font-medium">Seçenekler (virgülle)</span>
              <input name="options" className="field-input" placeholder="LinkedIn, Referans, Etkinlik" />
            </label>
            <div>
              <Button type="submit">Alan ekle</Button>
            </div>
          </form>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Özel alan şemasını yalnızca yöneticiler değiştirir.</p>
        )}
      </section>
      ) : null}

      {show("import") ? (
        <div className="max-w-3xl">
          <ImportSections isAdmin={isAdmin} nimble={features.nimbleImports()} />
        </div>
      ) : null}
    </div>
  );
}
