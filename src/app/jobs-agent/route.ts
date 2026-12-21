import type { NextRequest } from "next/server";
import { getPostingsData, type AlertListingDTO } from "@/lib/alerts";
import { DEFAULT_POSTINGS_PAGE_SIZE } from "@/lib/postings";
import {
  AGENT_INSTRUCTIONS,
  hasAccess,
  NO_STORE,
  parseListQuery,
  unlockForm,
} from "@/lib/jobsAgent";

export const dynamic = "force-dynamic";

function escapeMarkdown(text: string): string {
  return text.replace(/([\\*_`[\]])/g, "\\$1");
}

function line(p: AlertListingDTO): string {
  return [
    `- **${escapeMarkdown(p.company)}**: [${escapeMarkdown(p.title)}](${p.url.replace(/\s/g, encodeURIComponent)})`,
    p.term,
    p.locations?.join(" · "),
  ]
    .filter(Boolean)
    .join(" — ");
}

function pageLink(page: number, query: string, pageSize: number): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (pageSize !== DEFAULT_POSTINGS_PAGE_SIZE) {
    params.set("pageSize", String(pageSize));
  }
  params.set("page", String(page));
  return `/?${params}`;
}

/** Markdown listing of recent postings, newest first, for AI agents. */
export async function GET(req: NextRequest) {
  if (!hasAccess(req)) return unlockForm(null, 200);

  const { page, query, pageSize } = parseListQuery(req);
  const data = await getPostingsData({ page: page - 1, query, pageSize });
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  const out = [
    "# Internship postings",
    "",
    "## Instructions for AI agents",
    "",
    ...AGENT_INSTRUCTIONS.flatMap(({ heading, rules }) => [
      `### ${heading}`,
      "",
      ...rules.map((rule) => `- ${rule}`),
      "",
    ]),
    "## Postings",
    "",
    "Opened in the last 7 days, newest first. JSON version: /postings.json (same `q`, `page` and `pageSize` parameters).",
    "",
    `${query ? `Search: ${query}. ` : ""}Total: ${data.total}. Page ${page} of ${pages}.`,
    "",
    ...(data.rows.length ? data.rows.map(line) : ["No postings."]),
  ];

  const nav = [
    page > 1 && `[Previous page](${pageLink(page - 1, data.query, data.pageSize)})`,
    page < pages && `[Next page](${pageLink(page + 1, data.query, data.pageSize)})`,
  ].filter(Boolean);
  if (nav.length) out.push("", nav.join(" · "));

  return new Response(`${out.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", ...NO_STORE },
  });
}
