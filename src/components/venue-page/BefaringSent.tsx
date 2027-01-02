import { useTranslations } from "next-intl";
export default function BefaringSent({ venueName }: { venueName: string }) {
  const t = useTranslations("Venues");
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold">{t("sentTitle")}</h2>
      <p className="mt-2 text-stone-600">{t("sentText", { name: venueName })}</p>
    </div>
  );
}
