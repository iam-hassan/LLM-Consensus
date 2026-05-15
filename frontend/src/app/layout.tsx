import type { Metadata } from "next";
import { Manrope, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700", "800"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Consensus Lab | Multi-Agent Reasoning Workspace",
  description:
    "A premium multi-agent consensus lab for AI reasoning, PBFT deliberation, and blockchain verification across validator models.",
  keywords: ["AI consensus", "research lab", "PBFT", "LLM", "reasoning", "Ethereum"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${mono.variable} font-sans text-ink bg-canvas`}>
        {children}
      </body>
    </html>
  );
}
