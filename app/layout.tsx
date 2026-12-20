import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VanishNote — Say it. Send it. Gone.",
  description:
    "Create an encrypted temporary message link with a lifetime of 1 hour to 7 days.",
  applicationName: "VanishNote",
  icons: {
    icon: "/logo.svg?v=20261221",
    shortcut: "/logo.svg?v=20261221",
    apple: "/logo.svg?v=20261221",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
