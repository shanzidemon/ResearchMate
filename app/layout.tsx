import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "Opportunity board · ResearchMate AIUB",
    template: "%s · ResearchMate AIUB",
  },
  description:
    "Explore thesis and independent research opportunities posted by AIUB students.",
};
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell />
        <main id="main" tabIndex={-1} className="container">
          {children}
        </main>
        <footer className="container footer">
          <strong>ResearchMate AIUB</strong>
        </footer>
      </body>
    </html>
  );
}
