import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Joke Agent",
  description: "An agent that finds the best jokes on demand."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
