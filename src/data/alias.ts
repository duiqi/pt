import { aliasKey } from "./slug.ts";

export type Forms = Record<string, string[]>;
export type Named = { alias: string; slug: string; source: string };

export function deriveAliases(
  slugs: Iterable<string>,
  forms: Forms,
  named: Named[],
) {
  const canonical = new Set(slugs);
  const map = new Map<string, { slug: string; source: string }>();
  const errors: string[] = [];

  const add = (alias: string, slug: string, source: string) => {
    const key = aliasKey(alias);
    if (!key) return;
    if (!canonical.has(slug))
      return void errors.push(
        `${source}: "${alias}" -> ${slug}, no such operator`,
      );
    const had = map.get(key);
    if (had && had.slug !== slug)
      errors.push(
        `${key}: ${had.slug} (${had.source}) and ${slug} (${source})`,
      );
    else if (!had) map.set(key, { slug, source });
  };

  for (const s of canonical) add(s, s, "slug");
  for (const n of named) add(n.alias, n.slug, n.source);

  const aliasesOf = (slug: string) =>
    [...map].filter(([, v]) => v.slug === slug).map(([k]) => k);

  for (const [base, list] of Object.entries(forms)) {
    const unknown = [base, ...list].filter((s) => !canonical.has(s));
    if (unknown.length) {
      errors.push(`forms ${base}: no such operator ${unknown.join(", ")}`);
      continue;
    }
    const own = [base, ...list].map(aliasesOf);
    list.forEach((form, i) => {
      for (const a of own[0]) {
        add(`${a}${i + 2}`, form, `forms ${base}`);
        add(`${a}${"alter".repeat(i + 1)}`, form, `forms ${base}`);
      }
    });
    list.forEach((_, i) => {
      for (let m = 1; i + m < list.length; m++)
        for (const a of own[i + 1])
          add(`${a}${"alter".repeat(m)}`, list[i + m], `forms ${base}`);
    });
  }

  const aliases: Record<string, string> = {};
  for (const [key, { slug }] of [...map].sort())
    if (key !== aliasKey(slug)) aliases[key] = slug;
  return { aliases, errors };
}
