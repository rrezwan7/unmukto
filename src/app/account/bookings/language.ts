import "server-only";
import { cookies } from "next/headers";

const preference = "unmukto-bookings-language";

export async function englishBookings() {
  return (await cookies()).get(preference)?.value === "en";
}

export async function switchLanguage(form: FormData) {
  "use server";
  (await cookies()).set(preference, form.get("language") === "en" ? "en" : "bn", {
    path: "/account/bookings", httpOnly: true, sameSite: "lax", maxAge: 31536000,
  });
}
