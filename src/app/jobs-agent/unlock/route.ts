import { NextResponse, type NextRequest } from "next/server";
import {
  accessCookieValue,
  isCorrectPasscode,
  JOBS_COOKIE,
  NO_STORE,
  unlockForm,
} from "@/lib/jobsAgent";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const input = form.get("passcode");
  if (typeof input !== "string" || !isCorrectPasscode(input)) {
    return unlockForm("Incorrect passcode.", 401);
  }

  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: "/", ...NO_STORE },
  });
  res.cookies.set(JOBS_COOKIE, accessCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
