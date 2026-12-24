import { BrandLogo } from "@/components/brand-logo";
import { signIn } from "@/auth";
import { googleStaffEnabled, isAuthConfigured } from "@/lib/admin-auth";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = isAuthConfigured();

  return (
    <main className="mx-auto w-full max-w-md p-8">
      <BrandLogo size={80} />
      <h1 className="mt-4 text-3xl font-bold">Unmukto admin</h1>
      <p className="mt-3 text-muted-foreground">Use your authorised team account.</p>
      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-red-700">
        Sign-in could not be completed. Use an authorized account or contact the site administrator.
      </p>}
      {googleStaffEnabled() && <form className="mt-6" action={async()=>{
        "use server";
        await signIn("google",{redirectTo:"/admin"})
      }}><button className="w-full rounded-xl bg-emerald-900 p-3 font-semibold text-white">Continue with Google</button></form>}
      {!configured ? (
        <p className="mt-6 rounded-md border p-4">Admin sign-in is awaiting setup. Contact the site administrator.</p>
      ) : (
        <form className="mt-6" action={async () => {
          "use server";
          await signIn("github", { redirectTo: "/admin" });
        }}>
          <button className="w-full rounded-xl border px-5 py-3 font-medium" type="submit">
            Sign in with GitHub
          </button>
        </form>
      )}
    </main>
  );
}
