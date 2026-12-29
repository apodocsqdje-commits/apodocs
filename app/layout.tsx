import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { I18nProvider } from "@/lib/i18nContext";
import { SessionUserProvider } from "@/lib/sessionContext";
import { getCurrentUser } from "@/lib/sessionPermissions";
import PwaManager from "@/components/PwaManager";
import Footer from "@/components/Footer";

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "ApoDocs v1.0 — Academic Core Edition | كليات الناظور",
  description:
    "المكتبة الجامعية الرقمية لكليات الناظور (FEGN, FLLAN, FSAN, FSJPN) — سلك الإجازة (Licence).",
  applicationName: "ApoDocs v1.0",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ApoDocs",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon-192x192.png",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [headerList, user] = await Promise.all([headers(), getCurrentUser()]);
  const nonce = headerList.get("x-nonce") || undefined;

  return (
    <html lang="ar" dir="rtl" className="h-full antialiased" data-csp-nonce={nonce ? "1" : undefined}>
      <body className="min-h-full flex flex-col font-sans zellige-bg text-slate-900">
        <SessionUserProvider
          user={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  role: user.role,
                  mustChangePassword: user.mustChangePassword,
                }
              : null
          }
        >
          <I18nProvider>
            <div className="min-h-screen flex flex-col">
              <div className="flex-1 flex flex-col">{children}</div>
              <Footer />
            </div>
            <PwaManager />
          </I18nProvider>
        </SessionUserProvider>
      </body>
    </html>
  );
}
