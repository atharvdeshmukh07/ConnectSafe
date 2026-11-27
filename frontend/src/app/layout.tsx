import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ConnectSafe | Reasoned Flight Layover & Transfer Engine",
  description: "Calibrated flight layover buffer predictions and flight recommendations with plain-language reasons.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#070a12] bg-tech-grid text-slate-100 selection:bg-sky-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
