import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studio North — Project delivery",
  description: "A workspace board for project milestones, tasks, and team activity.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
