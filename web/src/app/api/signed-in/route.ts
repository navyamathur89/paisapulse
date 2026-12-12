import type { NextRequest } from "next/server";

/**
 * Is there a sign-in session cookie? Answers without touching Auth.js, so guests who never
 * sign in get no cookies at all (Auth.js sets CSRF cookies on any of its own routes).
 */
export function GET(req: NextRequest) {
  const signedIn = req.cookies.getAll().some((c) => /^(__Secure-)?authjs\.session-token(\.\d+)?$/.test(c.name));
  return Response.json({ signedIn }, { headers: { "Cache-Control": "no-store" } });
}
