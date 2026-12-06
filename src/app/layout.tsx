import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Talent Lens",
  description: "AI-assisted resume screening for recruiters",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-line bg-panel/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent2 text-bg font-bold">
                T
              </span>
              <span className="text-lg font-semibold tracking-tight">Talent Lens</span>
            </Link>
            <nav className="flex items-center gap-5 text-sm">
              <Link href="/" className="text-muted hover:text-accent">
                Roles
              </Link>
              <Link href="/analytics" className="text-muted hover:text-accent">
                Insights
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10"><Suspense fallback={<p className="text-muted">Loading…</p>}>{children}</Suspense></main>
      </body>
    </html>
  );
}
