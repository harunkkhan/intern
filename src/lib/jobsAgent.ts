import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const JOBS_COOKIE = "jobs_access";
export const NO_STORE = { "Cache-Control": "no-store" };

export const AGENT_INSTRUCTIONS = [
  {
    heading: "Before the first application",
    rules: [
      "Ask the person each question below once and store the answers in memory. Reuse them for every later application. Ask again only if an answer is missing or the person changes it.",
      "Login: how to handle application portals that require an account (e.g. Workday, Greenhouse): create a new account, sign in with Google or LinkedIn, or stop and let the person log in. Remember the chosen method. Never store passwords or other credentials in memory; if a password is needed, ask the person to enter it.",
      "Work authorization: whether they are authorized to work in the US, and whether they need visa sponsorship now or in the future.",
      "Location preferences: acceptable cities or regions, remote, hybrid or onsite, and willingness to relocate.",
      "School: school, degree, major, expected graduation date and GPA.",
      "Standard form answers: which resume and cover letter (if any) to use, EEO and demographic answers (or decline to answer), how they heard about the company, and start date availability.",
      "Submission: whether to show them each completed application for confirmation before submitting, or to submit it directly once complete.",
    ],
  },
  {
    heading: "For each posting",
    rules: [
      "Before applying, check how many applications the person has already submitted to that company. If it is 2 or more, ask the person whether to apply to this posting, and apply only if they say yes.",
      "If a posting lists more than one location, ask the person which location to apply to, offering exactly the locations listed for that posting. Suggest one based on their location preferences, but still ask.",
      "If the application asks something you cannot answer from memory, ask the person instead of guessing. Store the answer in memory if it is likely to come up again.",
      "Follow the person's submission preference: if they want to confirm first, do not submit until they do.",
    ],
  },
];

function passcode(): string {
  const value = process.env.JOBS_PASSCODE;
  if (!value) throw new Error("JOBS_PASSCODE is not set");
  return value;
}

function sameDigest(a: string, b: string): boolean {
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db);
}

/** Derived from the passcode, so rotating the passcode invalidates every cookie. */
export function accessCookieValue(): string {
  return createHmac("sha256", passcode()).update("jobs-access").digest("hex");
}

export function isCorrectPasscode(input: string): boolean {
  return sameDigest(input, passcode());
}

export function hasAccess(req: NextRequest): boolean {
  const value = req.cookies.get(JOBS_COOKIE)?.value;
  return value !== undefined && sameDigest(value, accessCookieValue());
}

export function unlockForm(error: string | null, status: number): Response {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Postings</title></head>
<body>
<form method="post" action="/unlock">
<label>Passcode <input type="password" name="passcode" autofocus required></label>
<button type="submit">Unlock</button>
</form>${error ? `\n<p>${error}</p>` : ""}
</body>
</html>
`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE },
  });
}

export function parseListQuery(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  return {
    page,
    query: params.get("q") ?? "",
    pageSize: Number(params.get("pageSize") ?? ""),
  };
}
