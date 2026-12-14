import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "FORGE® — Digital experiences, engineered to move you.",
    template: "%s — FORGE®",
  },
  description:
    "Forge designs and engineers high-performance digital experiences that turn ambitious ideas into exceptional products.",
  applicationName: "FORGE",
  keywords: [
    "frontend development",
    "digital product design",
    "web development agency",
    "UI/UX design",
    "performance optimization",
  ],
  openGraph: {
    title: "FORGE® — Digital experiences, engineered to move you.",
    description:
      "A digital product studio for ambitious teams. Thoughtful design, exceptional engineering, and results you can measure.",
    type: "website",
    siteName: "FORGE",
  },
  twitter: {
    card: "summary_large_image",
    title: "FORGE® — Digital experiences, engineered to move you.",
    description:
      "A digital product studio for ambitious teams. Thoughtful design, exceptional engineering, and results you can measure.",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090d",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
