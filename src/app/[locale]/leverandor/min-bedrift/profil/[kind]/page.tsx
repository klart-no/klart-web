import { notFound } from "next/navigation";
import DjProfile from "@/components/signup/DjProfile";
import PhotographerProfile from "@/components/signup/PhotographerProfile";
import RentalProfile from "@/components/signup/RentalProfile";
import { isKind } from "@/lib/supplierStart";
export const metadata = {
  title: "Min bedrift · Fullfør profil | NordicOccasions",
  robots: { index: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  const { kind } = await params;
  if (!isKind(kind)) notFound();
  const Editor = {
    dj: DjProfile,
    photographer: PhotographerProfile,
    rental: RentalProfile,
  }[kind];
  return <Editor />;
}
