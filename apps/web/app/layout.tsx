import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MUSKY AI — Agent Workspace",
  description: "Manual-control SuperAgent workspace for research, engineering, and creative tasks."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
