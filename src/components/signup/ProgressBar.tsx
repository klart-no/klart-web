import { useTranslations } from "next-intl";
export default function ProgressBar({
  current,
  labels,
  disabled,
  back,
}: {
  current: number;
  labels: string[];
  disabled: boolean;
  back: (index: number) => void;
}) {
  const t = useTranslations("Signup");
  return (
    <ol className="flex gap-2" aria-label={t("progress")}>
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={current === i ? "step" : undefined}
          className={
            "flex-1 border-t-4 pt-2 text-center text-xs sm:text-sm " +
            (i === current
              ? "border-navy-900 font-semibold"
              : i < current
                ? "border-gold-500 text-gold-800"
                : "border-stone-200 text-stone-500")
          }
        >
          {i < current ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => back(i)}
              className="underline underline-offset-4"
            >
              {label}
            </button>
          ) : (
            label
          )}
        </li>
      ))}
    </ol>
  );
}
