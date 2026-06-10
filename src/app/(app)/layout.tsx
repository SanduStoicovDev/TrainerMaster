import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";
import { IosInstallBanner } from "@/components/IosInstallBanner";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="w-full flex-1 lg:pl-60">
      {/* mobile: colonna telefono; desktop: contenuto largo accanto alla sidebar */}
      <div className="mx-auto w-full max-w-lg pt-[env(safe-area-inset-top)] pb-32 lg:max-w-4xl lg:pt-2 lg:pb-12">
        {children}
      </div>
      <IosInstallBanner />
      <BottomNav />
    </div>
  );
}
