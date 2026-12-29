import { prisma } from "@/lib/prisma";

const unique = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b, "tr"));
export const sourceText = (names: string[]) => unique(names).join(", ");

// RAISE notes where a person came from as a tag; a company's source is the tags of its people.
export async function companySources(companyIds?: string[]) {
  const links = await prisma.contactTag.findMany({
    where: { contact: { companyId: companyIds ? { in: companyIds } : { not: null } } },
    select: { tag: { select: { name: true } }, contact: { select: { companyId: true } } },
  });
  const names = new Map<string, string[]>();
  for (const link of links) {
    const id = link.contact.companyId!;
    const list = names.get(id);
    if (list) list.push(link.tag.name);
    else names.set(id, [link.tag.name]);
  }
  return new Map([...names].map(([id, list]) => [id, unique(list)]));
}
