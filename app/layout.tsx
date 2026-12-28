import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";
import "./ev.css";

// the brand typeface (MentSpire playbook, section 8)
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "holistic makeover.lk | Body, mind, skin, hair and smile for the big day", template: "%s | holistic makeover.lk" },
  description: "Find trainers, yoga and meditation teachers, estheticians, hair clinics, cosmetic dentists, academies and coaches in Sri Lanka who can start weeks or months before your event. Searching and sending requests are free.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbf6f0",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={poppins.variable}>
      <body>
        <SiteHeader />
        <main id="top">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
