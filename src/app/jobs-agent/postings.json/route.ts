import { NextResponse, type NextRequest } from "next/server";
import { getPostingsData } from "@/lib/alerts";
import {
  AGENT_INSTRUCTIONS,
  hasAccess,
  NO_STORE,
  parseListQuery,
} from "@/lib/jobsAgent";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!hasAccess(req)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const { page, query, pageSize } = parseListQuery(req);
  const data = await getPostingsData({ page: page - 1, query, pageSize });

  return NextResponse.json(
    {
      instructions: AGENT_INSTRUCTIONS,
      page,
      pageSize: data.pageSize,
      total: data.total,
      postings: data.rows.map(({ company, title, url, term, locations }) => ({
        company,
        title,
        url,
        term,
        locations,
      })),
    },
    { headers: NO_STORE },
  );
}
