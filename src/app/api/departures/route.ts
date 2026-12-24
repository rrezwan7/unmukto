import { managedWrite } from "@/lib/managed-write";
import { checkAdminApi } from "@/lib/admin-auth";
import { parseDepartureSchedule } from "@/lib/departure-schedule";
import { stageOf } from "@/lib/launch";
import { isDatabaseId, isRecord, lockTour } from "@/lib/tour-editor";

export async function GET() {
    const denied = await checkAdminApi();
    if (denied) return denied;
    const { db } = await import("@/prisma/db");
    const departures = await db.orm.public.Departure.all();

    return Response.json({
        success: true,
        departures,
    });
}

export const POST = managedWrite(handlePOST);
async function handlePOST(request: Request) {
    const { db } = await import("@/prisma/db");
    try {
        const body: unknown = await request.json().catch(() => null);
        if (!isRecord(body)) return Response.json({ success: false, error: "Enter valid departure details." }, { status: 400 });

        const tourId = Number(body.tourId);
        if (!isDatabaseId(tourId)) {
            return Response.json({ success: false, error: "Choose a valid tour." }, { status: 400 });
        }
        const parsed = parseDepartureSchedule(body);
        if (parsed.error) {
            return Response.json({ success: false, error: parsed.error }, { status: 400 });
        }
        return await db.transaction(async (tx) => {
            await lockTour(tx, tourId);
            const tour = await tx.orm.public.Tour.where({ id: tourId }).first();
            if (!tour || stageOf(tour) === "archived") {
                return Response.json({ success: false, error: "Choose a tour that is not archived." }, { status: 409 });
            }
            const departure = await tx.orm.public.Departure.create({ tourId, ...parsed.schedule, customerVisible: false, bookingOpen: false });

            return Response.json({ success: true, departure }, { status: 201 });
        });
    } catch (error) {
        console.error("CREATE DEPARTURE ERROR:", error);

        return Response.json(
            {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            },
            { status: 500 }
        );
    }
}
