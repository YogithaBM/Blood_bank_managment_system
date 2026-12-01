import "./globals.css";
import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Shell from "@/components/Shell";

const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--font-outfit" });

export const metadata: Metadata = {
  title: "Online Blood Bank Management System",
  description: "SDF assignment prototype",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${outfit.className} ${outfit.variable}`}><Shell>{children}</Shell></body>
    </html>
  );
}
