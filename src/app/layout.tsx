import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { getContent } from "@/lib/content";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { business } = (await getContent()).settings;
  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: `${business.name} | ${business.tagline.replace(/\.$/, "")}`,
      template: `%s | ${business.name}`,
    },
    description: business.description,
    applicationName: business.name,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#242529",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={outfit.variable}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
