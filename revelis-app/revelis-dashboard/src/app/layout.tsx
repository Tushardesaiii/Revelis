import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth-context";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Revelis Console — Organizer & Superadmin",
  description:
    "Single console to run Revelis: events, payments, trust & safety, on-ground ops and social.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full`}>
      <body className="min-h-full bg-app-black text-text-primary">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
