import type { Blackboard } from "./types.ts";

const value = (
  blackboard: Record<string, number>,
  key: string,
): number | undefined => {
  if (key in blackboard) return blackboard[key];
  const k = Object.keys(blackboard).find(
    (b) => b.toLowerCase() === key.toLowerCase(),
  );
  return k === undefined ? undefined : blackboard[k];
};

export type RichNode =
  | { kind: "text"; text: string }
  | { kind: "style"; style: string; children: RichNode[] }
  | { kind: "term"; term: string; children: RichNode[] }
  | { kind: "var"; key: string; negate: boolean; format: string };

const TOKEN = /<([@$])([^>]+)>|<\/>|\{(-?)([^{}:]+)(?::([^{}]*))?\}/g;

export function parseRich(text: string): RichNode[] {
  const root: RichNode[] = [];
  const stack: RichNode[][] = [root];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const top = stack[stack.length - 1];
    if (m.index > last)
      top.push({ kind: "text", text: text.slice(last, m.index) });
    last = m.index + m[0].length;
    if (m[0] === "</>") {
      if (stack.length > 1) stack.pop();
    } else if (m[1] === "@") {
      const node: RichNode = { kind: "style", style: m[2], children: [] };
      top.push(node);
      stack.push(node.children);
    } else if (m[1] === "$") {
      const node: RichNode = { kind: "term", term: m[2], children: [] };
      top.push(node);
      stack.push(node.children);
    } else {
      top.push({
        kind: "var",
        key: m[4],
        negate: m[3] === "-",
        format: m[5] ?? "",
      });
    }
  }
  const top = stack[stack.length - 1];
  if (last < text.length) top.push({ kind: "text", text: text.slice(last) });
  return root;
}

export function formatVar(
  value: number,
  format: string,
  negate = false,
): string {
  let v = negate ? -value : value;
  const pct = format.endsWith("%");
  if (pct) v *= 100;
  const decimals = format.includes(".")
    ? format.length - format.indexOf(".") - 1 - (pct ? 1 : 0)
    : format === ""
      ? -1
      : 0;
  let s: string;
  if (decimals < 0) {
    s = String(Number(v.toFixed(6)));
  } else {
    s = v.toFixed(decimals);
  }
  return s + (pct ? "%" : "");
}

export function plainRich(text: string, blackboard: Blackboard): string {
  const walk = (nodes: RichNode[]): string =>
    nodes
      .map((n) => {
        switch (n.kind) {
          case "text":
            return n.text;
          case "var":
            return value(blackboard, n.key) !== undefined
              ? formatVar(value(blackboard, n.key)!, n.format, n.negate)
              : `{${n.key}}`;
          default:
            return walk(n.children);
        }
      })
      .join("");
  return walk(parseRich(text));
}
