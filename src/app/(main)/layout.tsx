import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

/**
 * Chrome for the portfolio side of the site.
 *
 * This is a route group, so it adds no URL segment: `(main)/page.tsx` is still
 * `/`. Keeping Header and Footer here rather than in the root layout lets
 * /photography present itself without site navigation.
 */
export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
