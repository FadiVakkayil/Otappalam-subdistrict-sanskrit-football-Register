import type { Metadata, Viewport } from "next";
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Malayalam,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const notoMalayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  variable: "--font-malayalam",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["500", "600", "700"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Sanskrit Football Tournament — School Registration & Management",
    template: "%s | Sanskrit Football Tournament",
  },
  description:
    "Official school team registration, knockout fixture management, live match scorekeeping, and tournament results platform for the Sanskrit Football Tournament.",
  openGraph: {
    title: "Sanskrit Football Tournament",
    description:
      "School team registration, knockout fixtures, live scorekeeping, and official tournament results.",
    type: "website",
    locale: "en_IN",
    siteName: "Sanskrit Football Tournament",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sanskrit Football Tournament",
    description:
      "Official school registration and live tournament management system.",
  },
};

export const viewport: Viewport = {
  themeColor: "#2589E8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakarta.variable} ${notoMalayalam.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-canvas text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
