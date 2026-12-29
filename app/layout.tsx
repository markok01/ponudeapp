import type { Metadata, Viewport } from "next";
import { Geist_Mono, Montserrat } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Koristi je samo dnevnik konverzije; učita se kad zatreba.
  preload: false,
});

export const metadata: Metadata = {
  title: "PonudeApp — Cenovnici i ponude",
  description: "MVP aplikacija za upravljanje cenovnicima i pravljenje ponuda",
  applicationName: "PonudeApp",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PonudeApp",
  },
  icons: {
    icon: [{ url: "/icons/favicon.svg", type: "image/svg+xml", sizes: "any" }],
    apple: [{ url: "/icons/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  /** Tastatura na mobilnom smanjuje layout umesto da prekrije sadržaj */
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0c0f" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="sr"
      className={`${montserrat.variable} ${geistMono.variable} h-full font-sans`}
      suppressHydrationWarning
    >
      <body className="min-h-full antialiased" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
