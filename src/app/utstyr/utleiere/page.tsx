import { Directory } from "@/components/hub/Directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "Utleiere | NordicOccasions" };
export default function Page(
  props: Omit<Parameters<typeof Directory>[0], "kind">,
) {
  return <Directory {...props} kind="rental" />;
}
