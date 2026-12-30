import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "LingoMaster - Learn Languages with AI Personal Assistant & Gamified Paths",
  description:
    "Duolingo-style language learning app with topic-wise progressive levels, AI personal assistant, and interactive speaking, reading, listening, and writing exercises.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#f7f9fa] text-slate-900 antialiased selection:bg-emerald-200">
        {children}
      </body>
    </html>
  );
}
