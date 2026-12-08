import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter } from "next/font/google";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { env } from "@/lib/env";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: {
    default: "CineMatch — Swipe your way to movie night",
    template: "%s · CineMatch",
  },
  description:
    "A swipe-to-match movie discovery app. Build a taste profile, find films you actually want to watch, and settle movie night in minutes.",
  applicationName: "CineMatch",
  keywords: ["movies", "movie night", "film discovery", "watchlist", "TMDB"],
  openGraph: {
    type: "website",
    siteName: "CineMatch",
    title: "CineMatch — Swipe your way to movie night",
    description:
      "Swipe through films, build a taste profile, and find something everyone actually wants to watch.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CineMatch — Swipe your way to movie night",
    description:
      "Swipe through films, build a taste profile, and find something everyone actually wants to watch.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`}>
      <body className="grain flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only rounded-full bg-ember-500 px-4 py-2 text-sm font-medium text-ink-950 focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-60"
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
