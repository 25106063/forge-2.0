import type { Metadata } from "next";
import "./procurement.css";
export const metadata: Metadata = {
  title: "Forge 2.0 | Procurement workspace",
  description: "Sign in to manage procurement requests, approvals, and supplier records.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
