import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/data/portfolio";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — Portfolio`,
    template: `%s — ${siteConfig.name}`,
  },
  description: `${siteConfig.role}. ${siteConfig.tagline}`,
  keywords: [
    "portfolio",
    "electrical and computer engineering",
    "UT Austin",
    "software engineer",
    "embedded systems",
  ],
  authors: [{ name: siteConfig.name }],
  openGraph: {
    title: `${siteConfig.name} — Portfolio`,
    description: siteConfig.tagline,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      /*
       * Required for Next 16 to snap to the top of a new page instead of
       * animating there.
       *
       * globals.css sets `scroll-behavior: smooth` on this element, which is what
       * makes the portfolio's in-page anchor links glide. Up to Next 15 the router
       * temporarily forced `scroll-behavior: auto` around every navigation so that
       * route changes stayed instant. Next 16 stopped doing that by default and now
       * only does it when this attribute is present — it reads the data attribute,
       * not the CSS property.
       *
       * Without it, a route change inherits the smooth behaviour and the browser
       * *animates* all the way from wherever you were to the top of the new page.
       * That was very visible in the photography section: clicking through from the
       * foot of one album flew the viewport up the whole of the next one, tripping
       * every scroll reveal on the way past, so the album was already fully
       * revealed by the time you arrived and had nothing left to give as you
       * scrolled down through it.
       *
       * Set here rather than in the photography layout because <html> is only
       * rendered once, and the same override is wanted everywhere.
       */
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/*
        Chrome (Header/Footer) lives in the `(main)` route group layout, not
        here, so sections with their own presentation — like /photography —
        can render on a bare page without inheriting site navigation.
      */}
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
