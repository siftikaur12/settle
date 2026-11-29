import type { EstateDocument } from "./demoData";

/** Flattens a document into numbered text lines, remembering which lines map to citable snippets. */
export function docLines(d: EstateDocument): { lines: string[]; snippets: (string | undefined)[] } {
  if (d.textLines) return { lines: d.textLines, snippets: d.textLines.map((_, i) => `line-${i}`) };
  const c = d.content;
  if (!c) return { lines: [], snippets: [] };
  const lines: string[] = [];
  const snippets: (string | undefined)[] = [];
  const push = (t: string, id?: string) => {
    lines.push(t);
    snippets.push(id);
  };
  push(`${c.issuer} — ${c.issuerTagline}`);
  push(c.title);
  c.meta.forEach(([k, v]) => push(`${k}: ${v}`));
  c.sections.forEach((s) => {
    if (s.title) push(`[${s.title}]`);
    s.lines.forEach((l) => push([l.date, l.text, l.amount].filter(Boolean).join("  "), l.id));
    s.kv?.forEach(([k, v]) => push(`${k}: ${v}`));
  });
  push(c.footer);
  return { lines, snippets };
}
