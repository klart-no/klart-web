import { Detail } from "@/components/hub/Directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "fotograf | NordicOccasions" };
export default function Page(
  props: Omit<Parameters<typeof Detail>[0], "kind">,
) {
  return <Detail {...props} kind="photographer" />;
}
