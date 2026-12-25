import { authorizeApi } from "@/lib/admin-auth";
import { loadBoarding, updateBoarding } from "@/lib/boarding-server";
import { isDatabaseId } from "@/lib/tour-editor";

type Context = { params: Promise<{ id: string }> };
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
export async function GET(_: Request, { params }: Context) {
  const id = Number((await params).id);
  const user = await authorizeApi(undefined, "assign", id);
  if (user instanceof Response) return user;
  const sheet = isDatabaseId(id) && (await loadBoarding(id));
  return sheet ? reply(sheet) : reply({ error: "Departure unavailable." }, 404);
}
export async function POST(req: Request, { params }: Context) {
  const id = Number((await params).id);
  const user = await authorizeApi(req, "assign", id);
  if (user instanceof Response) return user;
  const input = await req.json().catch(() => null);
  if (!isDatabaseId(id) || !input || typeof input !== "object")
    return reply({ error: "Invalid request." }, 400);
  const error = await updateBoarding(id, user, input);
  if (error) return reply({ error }, 409);
  return reply(await loadBoarding(id));
}
