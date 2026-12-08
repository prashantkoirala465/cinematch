import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { env } from "@/lib/env";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: {
    default: "CineMatch — Match on movies together",
    template: "%s · CineMatch",
  },
  description: "Swipe through films solo or with a partner and settle movie night in minutes.",
  applicationName: "CineMatch",
  keywords: ["movies", "movie matching", "film discovery", "TMDB"],
  openGraph: {
    type: "website",
    siteName: "CineMatch",
    title: "CineMatch — Match on movies together",
    description: "Swipe through films solo or with a partner and settle movie night in minutes.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CineMatch — Match on movies together",
    description: "Swipe through films solo or with a partner and settle movie night in minutes.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only rounded-md bg-crimson-500 px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-60"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
