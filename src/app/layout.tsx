import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getSiteUrl } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Token Cost Calculator — Compare AI API Pricing",
  description:
    "Estimate AI API costs across models with live pricing, cache-aware breakdowns, batch discounts, and free-model discovery.",
  keywords: [
    "AI API cost calculator",
    "LLM token pricing",
    "OpenAI API pricing",
    "Claude API pricing",
    "Gemini API pricing",
    "DeepSeek pricing",
    "Grok API pricing",
    "prompt cache cost",
    "batch API discount",
  ],
  openGraph: {
    title: "Token Cost Calculator — Compare AI API Pricing",
    description:
      "Estimate AI API costs across models with live pricing, cache-aware breakdowns, batch discounts, and free-model discovery.",
    type: "website",
    siteName: "Token Cost Calculator",
  },
  twitter: {
    card: "summary_large_image",
    title: "Token Cost Calculator — Compare AI API Pricing",
    description:
      "Estimate AI API costs across models with verified pricing, cache-aware breakdowns and batch discounts.",
  },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#090a0f" },
  ],
  viewportFit: "cover" as const,
};

// Prevent theme flash before React hydration
const themeInit = `(function(){try{var t=localStorage.getItem("theme");var d=t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark");}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
