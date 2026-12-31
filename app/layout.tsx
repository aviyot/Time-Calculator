import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CustomAnalytics } from "./custom-analytics";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta-sans",
});

export const metadata: Metadata = {
  title: "Time Sum Calculator",
  description:
    "Calculate and sum hours, minutes, and seconds easily with a sleek multiplier.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body>
        {children}
        <CustomAnalytics />
      </body>
    </html>
  );
}
