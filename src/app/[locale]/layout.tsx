import SiteFrame from "@/components/layout/SiteFrame";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { directionOf, isLocale } from "@/i18n/languages";
import "../globals.css";

export const metadata: Metadata = {
  title: "NordicOccasions – Lokaler og tjenester til bryllup og fest",
  description:
    "Finn selskapslokaler, DJ, fotograf og utstyr til bryllup, bursdag og fest i hele Norge.",
};

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={directionOf(locale)}>
      <body className="bg-ivory text-navy-950 antialiased">
        <NextIntlClientProvider>
          <SiteFrame header={<Header />} footer={<Footer />}>
            {children}
          </SiteFrame>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
