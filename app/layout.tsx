import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, Noto_Sans_Sinhala, Noto_Sans_Tamil } from "next/font/google";
import LangSwitcher from "@/components/i18n/LangSwitcher";
import "./globals.css";
import "./app.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const notoSinhala = Noto_Sans_Sinhala({
  variable: "--font-noto-sinhala",
  subsets: ["sinhala"],
  preload: false,
});

const notoTamil = Noto_Sans_Tamil({
  variable: "--font-noto-tamil",
  subsets: ["tamil"],
  preload: false,
});

export const metadata: Metadata = {
  title: "eventvendors.lk | Event Vendors, Fitness Trainers, Academies and Coaches in Sri Lanka",
  description: "Find and Grow Talent in the Sri Lankan Event Industry. Find availability of an event vendor, or become one.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${dmSans.variable} ${notoSinhala.variable} ${notoTamil.variable}`} suppressHydrationWarning>
      <body>
        <LangSwitcher />
        {children}
      </body>
    </html>
  );
}
