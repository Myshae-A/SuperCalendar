import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Annual Calendar — Google Sheets Style",
  description: "Scalable annual and monthly calendar workspace powered by Firebase & Firestore.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
