import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18nContext";
import PwaManager from "@/components/PwaManager";
import Footer from "@/components/Footer";

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "ApoDocs - Nador University Platform",
  description: "Access lectures, exams, and summaries for all Nador faculties",
  applicationName: "ApoDocs",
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <I18nProvider>
          <div className="min-h-screen bg-gray-50 flex flex-col">
            <div className="flex-1 flex flex-col">{children}</div>
            <Footer />
          </div>
          <PwaManager />
        </I18nProvider>
      </body>
    </html>
  );
}
