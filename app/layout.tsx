import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const font = Figtree({ subsets: ["latin"], variable: "--font" });
export const metadata: Metadata = { title: "Portal Imobiliário" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="pt-BR" className={font.variable}><body>{children}</body></html>);
}
