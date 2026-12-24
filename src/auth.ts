import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { staffIdentity } from "@/lib/staff-policy";
import GitHub from "next-auth/providers/github";
import { isAllowedAdmin } from "@/lib/auth-policy";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub, Google({ checks: ["pkce", "state"] })],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google") {
        const identity = staffIdentity(account.provider, account.providerAccountId, profile);
        if (!identity || process.env.UNMUKTO_DEMO === "true") return false;
        const { db } = await import("@/prisma/db");
        const member = await db.orm.public.StaffMember.where({
          email: identity.email,
          active: true,
          demo: false,
        }).first();
        return !!member && (!member.subject || member.subject === identity.subject);
      }
      return (
        account?.provider === "github" &&
        isAllowedAdmin(account.providerAccountId, process.env.ADMIN_GITHUB_IDS)
      );
    },
    async jwt({ token, account, profile }) {
      // Never accept role or identity from a client session-update payload.
      if (account) {
        const { staffLogin, owner, logActivity } = await import("@/lib/staff");
        if (account.provider === "google") {
          const identity = staffIdentity(account.provider, account.providerAccountId, profile);
          if (!identity) return null;
          const revision = await staffLogin(identity.email, identity.subject);
          if (revision === null) return null;
          token.staffSubject = identity.subject;
          token.staffRevision = revision;
        } else if (account.provider === "github") {
          await logActivity(owner(account.providerAccountId, token.name), "Sign-in", "Signed in with GitHub");
        }
        token.adminGithubId = account.provider === "github" ? account.providerAccountId : undefined;
      }
      return token;
    },
    session({ session, token }) {
      session.adminGithubId = typeof token.adminGithubId === "string" ? token.adminGithubId : undefined;
      if (typeof token.staffSubject === "string" && typeof token.staffRevision === "number") {
        session.staffSubject = token.staffSubject;
        session.staffRevision = token.staffRevision;
      }
      return session;
    },
  },
});

declare module "next-auth" {
  interface Session {
    adminGithubId?: string;
    staffSubject?: string;
    staffRevision?: number;
  }
}
