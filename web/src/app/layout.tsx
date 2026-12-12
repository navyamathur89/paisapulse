import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { DataProvider } from "@/lib/store";
import "./globals.css";

// Both families include the rupee sign (U+20B9); checked against the font files.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PaisaPulse · Paisa gaya kahan?",
  description:
    "Upload the UPI statement you already have and see where your money went this month. Read in memory, never stored. No bank login, no SMS.",
};

export const viewport: Viewport = {
  themeColor: "#f5f2ec",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${inter.variable}`}>
      <body className="min-h-dvh bg-paper text-ink font-sans">
        <DataProvider>{children}</DataProvider>
      </body>
    </html>
  );
}
