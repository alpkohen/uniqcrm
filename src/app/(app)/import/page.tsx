import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui-helpers";
import { ImportSections } from "@/components/import-sections";
import { requireUser } from "@/lib/session";
import { features } from "@/lib/brand";

export default async function ImportPage() {
  const user = await requireUser();
  if (features.importInSettings()) redirect("/settings?tab=import");
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="İçe aktar" description="Kişi, firma ve fırsat verilerini CSV ile toplu ekleyin." />
      <ImportSections isAdmin={user.role === "ADMIN"} nimble={features.nimbleImports()} />
    </div>
  );
}
