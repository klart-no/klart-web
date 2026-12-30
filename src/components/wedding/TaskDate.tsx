import { useRef, useState } from "react";
import type { Task } from "@/lib/wedding";
const shortDate = new Intl.DateTimeFormat("nb-NO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export default function TaskDate({
  task,
  disabled,
  change,
}: {
  task: Task;
  disabled: boolean;
  change: (due: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [manual, setManual] = useState(false);
  const label = "Endre frist for " + task.name;
  return (
    <div className="relative">
      {!manual && (
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          className="whitespace-nowrap py-2 underline decoration-stone-300 underline-offset-4 hover:decoration-current"
          onClick={() => {
            try {
              field.current!.showPicker();
            } catch {
              setManual(true);
              requestAnimationFrame(() => field.current?.focus());
            }
          }}
        >
          {task.due ? shortDate.format(new Date(task.due)) : "Sett frist"}
        </button>
      )}
      <input
        type="date"
        aria-label={"Dato for " + task.name}
        disabled={disabled}
        tabIndex={manual ? 0 : -1}
        aria-hidden={!manual}
        style={
          manual
            ? { padding: "2px", margin: 0, fontSize: 14 }
            : {
                position: "absolute",
                pointerEvents: "none",
                inset: 0,
                width: "1px",
                height: "1px",
                opacity: 0,
                padding: 0,
                margin: 0,
              }
        }
        ref={field}
        value={task.due || ""}
        onBlur={() => setManual(false)}
        onChange={(e) => {
          if (e.target.validity.valid && e.target.value !== (task.due || ""))
            change(e.target.value);
        }}
      />
    </div>
  );
}
