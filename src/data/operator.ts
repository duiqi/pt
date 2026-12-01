import type { OperatorDoc, OperatorIndex } from "./types.ts";

const BASE = "/data/operators/";

export async function loadIndex(): Promise<OperatorIndex> {
  const r = await fetch(`${BASE}index.json`);
  if (!r.ok) throw new Error(`operator index: HTTP ${r.status}`);
  return (await r.json()) as OperatorIndex;
}

export async function loadAliases(): Promise<Record<string, string>> {
  const r = await fetch(`${BASE}aliases.json`);
  if (!r.ok) throw new Error(`operator aliases: HTTP ${r.status}`);
  return (await r.json()) as Record<string, string>;
}

export async function loadOperator(id: string): Promise<OperatorDoc> {
  const r = await fetch(`${BASE}${id}.json`);
  if (!r.ok) throw new Error(`operator ${id}: HTTP ${r.status}`);
  return (await r.json()) as OperatorDoc;
}
