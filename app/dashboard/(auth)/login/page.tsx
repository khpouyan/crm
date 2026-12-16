import { redirect } from "next/navigation";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { ClientLoginForm } from "@/components/client-portal/auth/client-login-form";

export const dynamic = "force-dynamic";

export default async function ClientLoginPage() {
  const user = await getCurrentClientUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main
      dir="rtl"
      className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-8"
    >
      <ClientLoginForm />
    </main>
  );
}
