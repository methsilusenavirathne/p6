import type { Metadata } from "next";
import {
  Abhaya_Libre,
  Geist,
  Geist_Mono,
  Noto_Sans_Sinhala,
} from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist-mono",
  display: "swap",
});

const notoSansSinhala = Noto_Sans_Sinhala({
  subsets: ["sinhala", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sinhala",
  display: "swap",
});

const abhayaLibre = Abhaya_Libre({
  subsets: ["sinhala", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-abhaya-libre",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Physics Paper Studio",
  description:
    "Question bank and print ready A4 exam paper composer for G.C.E. A/L Physics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} ${notoSansSinhala.variable} ${abhayaLibre.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen antialiased bg-paper text-ink"
      >
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
