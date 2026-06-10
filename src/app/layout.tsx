import type { Metadata, Viewport } from "next";
import { Unbounded, Manrope, Geist_Mono } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: ["400", "600", "700", "900"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TrainerMaster",
  description:
    "Il tuo preparatore atletico e nutrizionista personale: corpo, allenamenti, alimentazione e coach AI.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TrainerMaster",
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060709",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="it"
      className={`${unbounded.variable} ${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col overflow-x-hidden">
        {/* Atmosfera: blob luminosi in lento movimento + grana */}
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
          <div className="absolute -top-32 -left-24 h-105 w-105 rounded-full bg-volt/14 blur-[110px] animate-drift" />
          <div className="absolute top-1/3 -right-32 h-95 w-95 rounded-full bg-ice/11 blur-[120px] animate-drift-slow" />
          <div className="absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-ember/7 blur-[100px] animate-drift" />
          <div
            className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
            }}
          />
        </div>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
