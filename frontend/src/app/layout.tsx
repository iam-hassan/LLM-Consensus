import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LLM Consensus Chain | Decentralized AI Validator Network",
  description:
    "A decentralized multi-agent AI consensus system using PBFT-inspired consensus, Ethereum blockchain, hallucination detection, and real-time deliberation across 7 LLMs.",
  keywords: ["AI consensus", "blockchain", "PBFT", "LLM", "hallucination detection", "Ethereum"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
