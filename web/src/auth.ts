/**
 * Google sign-in (Auth.js). The session cookie holds only what the API needs: Google's opaque
 * user id and a short-lived ID token. Name, email and picture are dropped here and never stored.
 *
 * Env: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET (and the API's GOOGLE_CLIENT_ID =
 * AUTH_GOOGLE_ID). AUTH_TEST_LOGIN=1 + PP_TEST_AUTH_SECRET enable a fake login for local
 * end-to-end tests only; it is never enabled on Vercel.
 */
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

declare module "next-auth" {
  interface Session {
    idToken?: string;
    error?: "RefreshFailed";
  }
}

type Tok = {
  sub?: string;
  idToken?: string;
  refreshToken?: string;
  expiresAt?: number; // seconds
  error?: "RefreshFailed";
};

const testLogin = process.env.AUTH_TEST_LOGIN === "1" && !process.env.VERCEL && !!process.env.PP_TEST_AUTH_SECRET;

const providers: NextAuthConfig["providers"] = [
  Google({
    authorization: { params: { scope: "openid", access_type: "offline", prompt: "consent" } },
  }),
];
if (testLogin) {
  providers.push(
    Credentials({
      id: "test",
      name: "Test login",
      credentials: { user: { label: "Test user" } },
      authorize: (c) => (typeof c?.user === "string" && /^[a-z0-9-]{1,40}$/.test(c.user) ? { id: c.user } : null),
    }),
  );
}

async function refresh(t: Tok): Promise<Tok> {
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.AUTH_GOOGLE_ID ?? "",
        client_secret: process.env.AUTH_GOOGLE_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: t.refreshToken ?? "",
      }),
    });
    const body = await res.json();
    if (!res.ok || !body.id_token) throw new Error("refresh failed");
    return { ...t, idToken: body.id_token, expiresAt: Math.floor(Date.now() / 1000) + Number(body.expires_in ?? 3600), error: undefined };
  } catch {
    return { ...t, error: "RefreshFailed" };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/account" },
  callbacks: {
    async jwt({ token, account }) {
      const t = token as Tok;
      if (account?.provider === "google") {
        // Keep only what the API needs. Nothing about who the person is.
        return { sub: account.providerAccountId, idToken: account.id_token, refreshToken: account.refresh_token, expiresAt: account.expires_at };
      }
      if (account?.provider === "test") {
        return { sub: `test-${token.sub}`, idToken: `test:${process.env.PP_TEST_AUTH_SECRET}:${token.sub}`, expiresAt: Math.floor(Date.now() / 1000) + 3600 };
      }
      if (t.refreshToken && t.expiresAt && Date.now() / 1000 > t.expiresAt - 60) return refresh(t);
      return { sub: t.sub, idToken: t.idToken, refreshToken: t.refreshToken, expiresAt: t.expiresAt, error: t.error };
    },
    async session({ session, token }) {
      const t = token as Tok;
      return { expires: session.expires, idToken: t.idToken, error: t.error, user: {} } as typeof session;
    },
  },
});

export const TEST_LOGIN_ENABLED = testLogin;
