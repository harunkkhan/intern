import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// The agent-facing postings site. Gated by its own passcode cookie, not Supabase.
const JOBS_HOSTS = new Set(["jobs.harunkhan.org", "jobs.localhost"]);
const JOBS_PREFIX = "/jobs-agent";

// Next.js 16 "proxy" convention (formerly middleware). Refreshes the Supabase
// session cookie and gates page navigations.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const host = request.headers.get("host")?.split(":")[0];

  if (host && JOBS_HOSTS.has(host)) {
    const url = request.nextUrl.clone();
    url.pathname = path === "/" ? JOBS_PREFIX : `${JOBS_PREFIX}${path}`;
    return NextResponse.rewrite(url);
  }
  if (path === JOBS_PREFIX || path.startsWith(`${JOBS_PREFIX}/`)) {
    return new NextResponse(null, { status: 404 });
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    // Run on all paths except static assets, image files, and the Discord
    // interactions endpoint — that one verifies its own signature and has three
    // seconds to answer, which a Supabase round-trip it can't use eats into.
    "/((?!_next/static|_next/image|favicon.ico|api/discord/interactions|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
