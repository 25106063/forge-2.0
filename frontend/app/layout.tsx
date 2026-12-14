import type { Metadata } from "next";
import "./procurement.css";
export const metadata: Metadata = {
  title: "PurchaseDesk | Local procurement workspace",
  description: "A private, local workspace for managing purchase requests and approvals.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
