import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import JsonLd from "@/components/common/JsonLd";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://survex.co.za"),
  title: {
    default: "Survex | Built for South African SME's",
    template: "%s | Survex",
  },
  description:
    "Grow your buiness with Survex, a South African SME marketplace that connects you with local customers and businesses. Shop products and services with escrow-protected payments, from browsing to delivery.",
  icons: {
    icon: "/survex_minimalist_logo.png",
  },
  openGraph: {
    type: "website",
    siteName: "Survex",
    title: "Survex | Built for South African SME's",
    description:
      "Grow your buiness with Survex, a South African SME marketplace that connects you with local customers and businesses. Shop products and services with escrow-protected payments, from browsing to delivery.",
    images: ["/survex_logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Survex | Built for South African SME's",
    description:
      "Grow your buiness with Survex, a South African SME marketplace that connects you with local customers and businesses. Shop products and services with escrow-protected payments, from browsing to delivery.",
    images: ["/survex_logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "Survex",
            url: "https://survex.co.za",
            logo: "https://survex.co.za/survex_logo.png",
          }}
        />
        {children}
      </body>
    </html>
  );
}
