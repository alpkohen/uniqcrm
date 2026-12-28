import { foldTitle } from "@/lib/title-groups";

// Legal-form and filler words that people write inconsistently ("Akbank", "Akbank T.A.Ş.").
const FILLER = new Set(["as", "a", "s", "t", "ltd", "sti", "sirketi", "limited", "anonim", "san", "tic", "sanayi", "ticaret", "ve", "inc", "llc", "corp"]);

// Case-, accent- and punctuation-insensitive key used to spot a company that already exists under a slightly different spelling.
export function normalizeCompanyName(name: string) {
  const tokens = foldTitle(name)
    .replace(/[.,'"’`()\-_/&]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const kept = tokens.filter((token) => !FILLER.has(token));
  return (kept.length > 0 ? kept : tokens).join(" ");
}

// Finds a company that is already registered under a differently written name. An identical name wins over a loose match.
export function companyIndex(companies: { id: string; name: string }[]) {
  const exact = new Map<string, string>();
  const loose = new Map<string, string>();
  const key = (name: string) => normalizeCompanyName(name).replaceAll(" ", "");

  function add(id: string, name: string) {
    if (!exact.has(name)) exact.set(name, id);
    const looseKey = key(name);
    if (looseKey && !loose.has(looseKey)) loose.set(looseKey, id);
  }

  for (const company of companies) add(company.id, company.name);

  return { add, find: (name: string) => exact.get(name) ?? loose.get(key(name)) };
}
