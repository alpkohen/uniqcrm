import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { features } from "@/lib/brand";
import { ContactFields } from "@/components/contact-fields";
import { PageHeader } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { createContact } from "@/actions/contacts";

export default async function NewContactPage() {
  const user = await requireUser();
  const asSource = features.tagsAsSource();
  const [users, fields, tags] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    prisma.customField.findMany({ orderBy: { sortOrder: "asc" } }),
    asSource ? prisma.tag.findMany({ orderBy: { name: "asc" } }) : [],
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Yeni kişi" description={asSource ? "Kişi kartı ve özel alanlar." : "Kişi kartı ve özel alanlar. Etiketleri sonradan kartından ekleyebilirsiniz."} />
      <form action={createContact} className="rounded-xl border bg-card p-5">
        <ContactFields
          users={users}
          tags={tags}
          fields={fields}
          showTags={asSource}
          values={{ ownerId: user.id }}
        />
        <div className="mt-6">
          <Button type="submit">Kaydet</Button>
        </div>
      </form>
    </div>
  );
}
