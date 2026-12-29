import type { Prisma } from "@prisma/client";
import { searchCompanyIds } from "@/lib/search";

export async function buildCompanyWhere(q: string, tag = ""): Promise<Prisma.CompanyWhereInput> {
  const ids = q ? await searchCompanyIds(q, true) : null;
  return {
    AND: [ids ? { id: { in: ids } } : {}, tag ? { contacts: { some: { tags: { some: { tagId: tag } } } } } : {}],
  };
}
