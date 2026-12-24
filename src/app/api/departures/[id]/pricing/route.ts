import { managedWrite } from "@/lib/managed-write";
import { checkAdminApi } from "@/lib/admin-auth";

type Props = {
    params: Promise<{ id: string }>;
};

export async function GET(
    _request: Request,
    { params }: Props
) {
    const denied = await checkAdminApi();
    if (denied) return denied;
    const { db } = await import("@/prisma/db");
    try {
        const { id } = await params;
        const departureId = Number(id);

        if (!Number.isInteger(departureId)) {
            return Response.json(
                {
                    success: false,
                    error: "Invalid departure ID.",
                },
                { status: 400 }
            );
        }

        const [pricing, roomOptions] = await Promise.all([
            db.orm.public.DeparturePricing.where({ departureId }).first(),
            db.orm.public.DepartureRoomOption.where({ departureId }).all(),
        ]);

        return Response.json({
            success: true,
            pricing: pricing ?? null,
            roomOptions,
        });
    } catch (error) {
        console.error("GET DEPARTURE PRICING ERROR:", error);

        return Response.json(
            {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : String(error),
            },
            { status: 500 }
        );
    }
}

export const POST = managedWrite(handlePOST);
async function handlePOST(
    request: Request,
    { params }: Props
) {
    const { db } = await import("@/prisma/db");
    try {
        const { id } = await params;
        const departureId = Number(id);

        if (!Number.isInteger(departureId)) {
            return Response.json(
                {
                    success: false,
                    error: "Invalid departure ID.",
                },
                { status: 400 }
            );
        }

        const body = await request.json();

        const adultFare = Number(body.adultFare);
        const childFeeEnabled = Boolean(body.childFeeEnabled);
        const childFare = childFeeEnabled
            ? Number(body.childFare)
            : 0;

        if (!Number.isFinite(adultFare) || adultFare < 0) {
            return Response.json(
                {
                    success: false,
                    error: "Adult fare must be a valid non-negative number.",
                },
                { status: 400 }
            );
        }

        if (!Number.isFinite(childFare) || childFare < 0) {
            return Response.json(
                {
                    success: false,
                    error: "Child fare must be a valid non-negative number.",
                },
                { status: 400 }
            );
        }

        const values = {
    adultFare: String(adultFare),
    childFeeEnabled,
    childFare: String(childFare),
};

const pricing = await db.orm.public.DeparturePricing.upsert({
    create: {
        departureId,
        ...values,
    },
    update: values,
    conflictOn: { departureId },
});

        return Response.json(
            {
                success: true,
                pricing,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("CREATE DEPARTURE PRICING ERROR:", error);

        return Response.json(
            {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : String(error),
            },
            { status: 500 }
        );
    }
}