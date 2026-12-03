import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist } from "next/font/google";
import ThemeBootstrap from "@/components/theme-bootstrap";
import SiteAnalytics from "@/components/site-analytics";
import CurrentPageRecordActions from "@/components/shared/current-page-record-actions";
import PwaInstall from "@/components/shared/pwa-install";
import { ToastProvider } from "@/components/shared/toast-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ILPhotoX Shop | Rwanda's Online Marketplace",
  description:
    "Discover products from Rwandan merchants on ILPhotoX Shop.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ILPhotoX Shop",
  },
  icons: {
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    icon: [
      { url: "/pwa-192.png", sizes: "192x192", type: "image/png" },
      { url: "/pwa-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <ThemeBootstrap />
          <Suspense fallback={null}>
            <SiteAnalytics />
          </Suspense>
          <Suspense fallback={null}>
            <CurrentPageRecordActions />
          </Suspense>
          <Suspense fallback={null}>
            <PwaInstall />
          </Suspense>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
