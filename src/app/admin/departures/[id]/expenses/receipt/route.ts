import { checkAdminApi } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { isDatabaseId } from "@/lib/tour-editor";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAdminApi(undefined, "finance");
  if (denied) return denied;
  const trip = Number((await params).id),
    id = Number(new URL(request.url).searchParams.get("expense"));
  if (!isDatabaseId(trip) || !isDatabaseId(id)) return new Response(null, { status: 404 });
  const [row] = await db
    .runtime()
    .query(
      db.raw
        .sql`SELECT e.receipt FROM "TripExpense" e JOIN "TripLedger" l ON e."ledgerId"=l.id WHERE e.id=${id}::int AND l."departureId"=${trip}::int AND e.receipt IS NOT NULL`
        .returnsRow({ receipt: "pg/text@1" })
        .build(),
    );
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(row.receipt, "base64")), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
