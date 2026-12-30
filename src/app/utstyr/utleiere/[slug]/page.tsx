import { Detail } from "@/components/hub/Directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "Utleiere | NordicOccasions" };
export default function Page(
  props: Omit<Parameters<typeof Detail>[0], "kind">,
) {
  return <Detail {...props} kind="rental" />;
}
