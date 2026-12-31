import { ActionForm } from "@/components/action-form";
import { saveFee } from "@/app/change-actions";
import { LaunchPanel } from "../../launch-panel";
import { DuplicateForm } from "../../duplicate-form";
import { scheduleFields } from "@/lib/departure-schedule";
import { readPhotos } from "@/lib/tour-photos";
import { storageMode } from "@/lib/photo-storage";
import { publicGuide } from "@/lib/trip-content-server";
import { GuideEditor } from "../../guide-editor";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { getTourItinerary, isDatabaseId } from "@/lib/tour-editor";
import { db } from "@/prisma/db";
import ItineraryEditor from "./itinerary-editor";
import TourDetailsForm from "./tour-details-form";
import { PaymentPolicy } from "./payment-policy";

export default async function EditTourPage({ params }: PageProps<"/admin/tours/[id]">) {
  const staff = await requireAdminPage();
  const id = Number((await params).id);
  if (!isDatabaseId(id)) notFound();

  const tour = await db.orm.public.Tour.where({ id }).first();
  if (!tour) notFound();
  const { guide } = await publicGuide(id, []);
  const dates = await db.orm.public.Departure.where({ tourId: id })
    .orderBy((d) => d.departureDate.desc())
    .all();
  const photos = readPhotos(tour.coverImage, guide?.gallery);
  const itinerary = await getTourItinerary(tour.id);

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <Link href="/admin/tours" className="text-sm text-muted-foreground hover:underline">
          ← Back to Tours
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">{tour.title}</h1>
      </div>
      <LaunchPanel tour={tour} photos={photos.length > 0} itinerary={itinerary.days.length > 0} />
      <DuplicateForm
        tourId={id}
        title={tour.title}
        slug={tour.slug}
        dates={dates.map((d) => ({ id: d.id, day: scheduleFields(d).departureDate }))}
      />
      <TourDetailsForm key={tour.updatedAt} initialTour={tour} photos={photos} mode={storageMode()} />
      <GuideEditor id={tour.id} />
      <PaymentPolicy tourId={tour.id} />
      {staff.role === "owner" && <details className="rounded-2xl border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Booking modification fee · ৳{tour.modificationFee}</summary>
        <ActionForm action={saveFee.bind(null,id)} submit="Save fee">
          <p className="mt-3">Charge once per approved date, room, group or traveller replacement. Corrections are free.</p>
          <label>Fee (BDT) <input className="rounded-xl border p-2" type="number" required min="0" max="1000000" name="fee" defaultValue={tour.modificationFee} /></label>
        </ActionForm>
      </details>}
      <Link
        className="block rounded-xl border p-4 font-medium hover:bg-muted"
        href={"/admin/coupons?tour=" + id}
      >
        Group discounts →
      </Link>
      <div id="itinerary">
        <ItineraryEditor tourId={tour.id} initialItinerary={itinerary} />
      </div>
    </main>
  );
}
