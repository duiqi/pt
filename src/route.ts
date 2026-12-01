import { aliasKey } from "./data/slug.ts";
import type { OperatorIndex } from "./data/types.ts";

export const OPERATOR = "/operator/";

export const operatorPath = (slug: string) => `${OPERATOR}${slug}`;

const decoded = (pathname: string) => {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
};

export function router(index: OperatorIndex, aliases: Record<string, string>) {
  const canonical = new Map(Object.keys(index).map((s) => [aliasKey(s), s]));
  const nicknames = new Map(Object.entries(aliases));
  return (pathname: string): string | undefined => {
    const path = decoded(pathname);
    const rest = path.startsWith(OPERATOR) ? path.slice(OPERATOR.length) : path;
    const [first = ""] = rest.split("/").filter(Boolean);
    const key = aliasKey(first);
    return key ? (canonical.get(key) ?? nicknames.get(key)) : undefined;
  };
}
