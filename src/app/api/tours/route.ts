import { managedWrite } from "@/lib/managed-write";
import { checkAdminApi } from "@/lib/admin-auth";

export async function GET() {
    const denied = await checkAdminApi();
    if (denied) return denied;
    const { db } = await import("@/prisma/db");
    const tours = await db.orm.public.Tour.all();

    return Response.json({
        success: true,
        tours,
    });
}

export const POST = managedWrite(handlePOST);
async function handlePOST(request: Request) {
    const { db } = await import("@/prisma/db");
    const body = await request.json().catch(() => null);
    if (typeof body?.title !== "string" || !body.title.trim() || typeof body.slug !== "string" ||
        !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(body.slug) || body.slug.length > 120) {
        return Response.json({ error: "Enter a title and a URL using lowercase letters, numbers and hyphens." }, { status: 400 });
    }
    if (await db.orm.public.Tour.where({ slug: body.slug }).first()) {
        return Response.json({ error: "That URL already belongs to a tour." }, { status: 409 });
    }

    const tour = await db.orm.public.Tour.create({
        isActive: false, publication: "draft", usePaymentDefaults: true,
        title: body.title.trim(),
        slug: body.slug,
        description: body.description,
    });

    return Response.json(
        {
            success: true,
            tour,
        },
        { status: 201 }
    );
}