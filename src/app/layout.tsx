import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Bricolage_Grotesque } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { themeInitScript } from "@/components/theme";
import { sidebarInitScript } from "@/app/(app)/Sidebar";
import CookieNotice from "@/components/CookieNotice";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "OMNI EXPRESS",
  description:
    "Cash deposit and collection ledger with per-transaction verification.",
  // Internal financial tool — never indexed.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} ${display.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: sidebarInitScript }} />
      </head>
      <body className="font-sans">
        {children}
        <CookieNotice />
        <Toaster position="bottom-right" closeButton richColors theme="system" />
      </body>
    </html>
  );
}
