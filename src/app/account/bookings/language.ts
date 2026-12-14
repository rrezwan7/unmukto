import "server-only";
import { cookies } from "next/headers";

const preference = "unmukto-language";
const legacy = "unmukto-bookings-language";

export async function englishBookings() {
  const jar = await cookies();
  return (jar.get(preference) ?? jar.get(legacy))?.value === "en";
}

export async function switchLanguage(form: FormData) {
  "use server";
  (await cookies()).set(preference, form.get("language") === "en" ? "en" : "bn", {
    path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000,
  });
}
