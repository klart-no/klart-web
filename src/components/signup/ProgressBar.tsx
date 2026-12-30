export default function ProgressBar({
  current,
  labels,
}: {
  current: number;
  labels: string[];
}) {
  return (
    <ol className="flex gap-2" aria-label="Steg i registreringen">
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
          {label}
        </li>
      ))}
    </ol>
  );
}
