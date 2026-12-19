import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "JavaLab Studio — project hub",
  description: "Colab-style collaborative IDE for Java notebooks (.ijnb) and Java files.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#FAF9F6] text-[#26221C] antialiased">{children}</body>
    </html>
  );
}
