import { cache } from "react";
import { db } from "@/prisma/db";
import { owner, sandbox } from "./staff";
import { allows, isRole, staffSessionMatches, type Operator, type Permission } from "./staff-policy";

import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAllowedAdmin, isSameOrigin } from "./auth-policy";

export function isAuthConfigured() {
  return Boolean(
    process.env.AUTH_SECRET &&
    process.env.AUTH_GITHUB_ID &&
    process.env.AUTH_GITHUB_SECRET &&
    process.env.ADMIN_GITHUB_IDS?.trim(),
  );
}

export function googleStaffEnabled() {
  return (
    !sandbox && isAuthConfigured() && Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)
  );
}
async function resolveOperator(session: import("next-auth").Session | null): Promise<Operator | null> {
  if (!session) return null;
  const id = session.adminGithubId;
  if (id && isAllowedAdmin(id, process.env.ADMIN_GITHUB_IDS)) return owner(id, session.user?.name);
  if (!session.staffSubject || !googleStaffEnabled()) return null;
  const member = await db.orm.public.StaffMember.where({ subject: session.staffSubject })
    .include("assignments", (a) => a.select("departureId"))
    .first();
  if (
    !member ||
    !isRole(member.role) ||
    !staffSessionMatches(member, session.staffRevision, session.staffSubject)
  )
    return null;
  return {
    role: member.role,
    actor: "staff:" + member.id,
    name: member.name,
    departures: member.assignments.map((a) => a.departureId),
  };
}
const currentOperator = cache(async () => (isAuthConfigured() ? resolveOperator(await auth()) : null));
export async function requireAdminPage(permission: Permission = "manage", departureId?: number) {
  const operator = await currentOperator();
  if (!operator) redirect("/login");
  if (!allows(operator, permission, departureId)) redirect("/admin?denied=1");
  return operator;
}

export async function authorizeApi(
  request?: Request,
  permission: Permission = "manage",
  departureId?: number,
): Promise<Response | Operator> {
  const headers = { "Cache-Control": "no-store" };

  if (!isAuthConfigured()) {
    return Response.json(
      {
        success: false,
        error: "Admin sign-in is not configured.",
      },
      { status: 503, headers },
    );
  }

  const session = await auth();

  if (!session) {
    return Response.json({ success: false, error: "Sign in required." }, { status: 401, headers });
  }

  const operator = await resolveOperator(session);
  if (!operator || !allows(operator, permission, departureId)) {
    return Response.json({ success: false, error: "Admin access required." }, { status: 403, headers });
  }

  // Handle the origin rewritten by the Codespaces development proxy.
  let codespacesSameOrigin = false;

  if (
    request &&
    process.env.CODESPACES === "true" &&
    process.env.NODE_ENV === "development" &&
    process.env.AUTH_URL
  ) {
    try {
      const expected = new URL(process.env.AUTH_URL);

      codespacesSameOrigin =
        expected.protocol === "https:" &&
        request.headers.get("origin") === "http://localhost:3000" &&
        request.headers.get("x-forwarded-host") === expected.host &&
        request.headers.get("sec-fetch-site") === "same-origin";
    } catch {
      codespacesSameOrigin = false;
    }
  }

  if (request && !isSameOrigin(request, process.env.AUTH_URL) && !codespacesSameOrigin) {
    return Response.json(
      {
        success: false,
        error: "Request origin is not allowed.",
      },
      { status: 403, headers },
    );
  }

  return operator;
}
export async function checkAdminApi(
  request?: Request,
  permission: Permission = "manage",
  departureId?: number,
) {
  const access = await authorizeApi(request, permission, departureId);
  return access instanceof Response ? access : null;
}
