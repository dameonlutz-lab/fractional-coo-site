import type { Metadata } from "next";
import Link from "next/link";
import { TradeCenter } from "@/components/trade/trade-center";

export const metadata: Metadata = {
  title: "Trade Center",
  description: "Charts, quotes, and order routing.",
  // Private tool: keep it out of search results and away from the COO site's SEO.
  robots: { index: false, follow: false },
};

export default function TradePage() {
  return (
    <main className="flex-1 bg-background">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8 md:py-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">Trade Center</p>
            <h1 className="font-serif text-3xl font-medium md:text-4xl">Charts &amp; execution</h1>
          </div>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← Back to site
          </Link>
        </div>
        <TradeCenter />
        <p className="mt-8 max-w-3xl text-xs leading-relaxed text-muted-foreground">
          For personal use. Market data may be delayed. Nothing on this page is investment advice. Orders go to the broker
          you connect, in paper mode unless you switch it to live.
        </p>
      </div>
    </main>
  );
}
