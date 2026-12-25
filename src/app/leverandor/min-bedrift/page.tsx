import { Hub } from "@/components/hub/Hub";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Leverandører | NordicOccasions",
  robots: { index: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  return <Hub admin={false} result={(await searchParams).result} />;
}
