import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "NordicOccasions – Lokaler og tjenester til bryllup og fest",
  description:
    "Finn selskapslokaler, DJ, fotograf og utstyr til bryllup, bursdag og fest i hele Norge.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nb">
      <body className="bg-ivory text-navy-950 antialiased">
        <Header />
        <main className="mx-auto max-w-[1536px] px-5 sm:px-10 py-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
