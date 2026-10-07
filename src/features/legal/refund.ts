import type { LegalBlock, LegalDoc, LegalSection } from "./types";

/**
 * The refund policy is written in Ops -> Settings -> Refunds as plain text. This turns it
 * into the same document shape as /terms and /privacy, so all three pages look alike:
 *   - a first line naming the policy ("Ekatostore Refund Policy") is the page title's job - dropped;
 *   - text before the first numbered heading is the introduction;
 *   - "1. Cancelling" starts a section (the page numbers sections itself);
 *   - lines starting "- " (or "• ") become a bullet list; other lines, paragraphs.
 * Text without numbered headings still renders, as one "Policy" section.
 */
const HEADING = /^\s*\d{1,2}[.)]\s+(.{1,80})$/;
const BULLET = /^\s*[-•*]\s+(.*)$/;

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

function blocksOf(lines: string[]): LegalBlock[] {
  const out: LegalBlock[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) out.push(para.join(" "));
    para = [];
  };
  const flushList = () => {
    if (list.length) out.push({ list });
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    const b = BULLET.exec(line);
    if (b?.[1]) {
      flushPara();
      list.push(b[1].trim());
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return out;
}

export function refundPolicyDoc(text: string, updated: string): LegalDoc {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  // Drop a leading "... Refund Policy" title line - the page has its own title.
  const first = lines.findIndex((l) => l.trim());
  if (first >= 0 && /refund policy/i.test(lines[first] ?? "") && !HEADING.test(lines[first] ?? "")) lines.splice(first, 1);

  const introLines: string[] = [];
  const sections: { title: string; lines: string[] }[] = [];
  for (const line of lines) {
    const h = HEADING.exec(line);
    if (h?.[1] && !/[.!?]$/.test(h[1].trim())) sections.push({ title: h[1].trim(), lines: [] });
    else if (sections.length) sections[sections.length - 1]?.lines.push(line);
    else introLines.push(line);
  }

  const introBlocks = blocksOf(introLines);
  const intro = introBlocks.filter((b): b is string => typeof b === "string").join(" ");
  const used = new Set<string>();
  const out: LegalSection[] = sections.length
    ? sections.map((s) => {
        let id = slug(s.title);
        while (used.has(id)) id = `${id}-2`;
        used.add(id);
        return { id, title: s.title, blocks: blocksOf(s.lines) };
      })
    : [{ id: "policy", title: "Policy", blocks: introBlocks }];

  return {
    title: "Refund policy",
    updated,
    intro: sections.length ? intro : "",
    summary: [],
    sections: out,
  };
}
