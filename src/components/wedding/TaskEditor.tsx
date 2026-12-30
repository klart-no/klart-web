import { useEffect, useRef } from "react";
import {
  groupFor,
  taskGroups,
  taskId,
  type Task,
  type Wedding,
} from "@/lib/wedding";

export default function TaskEditor({
  edit,
  w,
  group,
  busy,
  close,
  commit,
}: {
  edit: number;
  w: Wedding;
  group: string;
  busy: boolean;
  close: () => void;
  commit: (tasks: Task[]) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = w.tasks[edit];
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="task-title"
      className="m-auto w-[min(94vw,38rem)] max-h-[92dvh] rounded-3xl bg-stone-50 p-4 text-navy-950 backdrop:bg-navy-950/40"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2 className="px-4 pt-2 text-2xl" id="task-title">
        {current ? "Endre oppgave" : "Ny oppgave"}
      </h2>
      <form
        key={edit}
        className="grid gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const field = (k: string) => String(f.get(k) || "").trim();
          const t = {
            ...current,
            skipped:
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") ===
              "skip",
            id: current ? taskId(current) : null,
            name: field("task"),
            category: field("category"),
            responsible: field("person"),
            due: field("due"),
            note: field("note"),
            priority: f.has("priority"),
            relative:
              !!current?.relative && (current.due || "") === field("due"),
            done: current?.done || false,
          };
          if (t.name)
            void commit(
              edit === -1
                ? [...w.tasks, t]
                : w.tasks.map((v, i) => (i === edit ? t : v)),
            );
        }}
      >
        <label className="sm:col-span-2">
          Oppgave
          <input
            name="task"
            required
            pattern=".*\S.*"
            defaultValue={current?.name}
            maxLength={160}
          />
        </label>
        <label>
          Kategori
          <select
            name="category"
            defaultValue={current ? groupFor(current) : group || taskGroups[0]}
          >
            {taskGroups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Dato (frist)
          <input type="date" name="due" defaultValue={current?.due} />
        </label>
        <label>
          Ansvarlig
          <input
            name="person"
            maxLength={80}
            defaultValue={current?.responsible}
          />
        </label>
        <label className="sm:col-span-2">
          Notat
          <textarea name="note" maxLength={500} defaultValue={current?.note} />
        </label>
        <label className="choice">
          <input
            type="checkbox"
            name="priority"
            defaultChecked={current?.priority}
          />
          Høy prioritet
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button className="primary" disabled={busy}>
            Lagre oppgave
          </button>
          <button
            type="button"
            className="minor"
            disabled={busy}
            onClick={close}
          >
            Avbryt
          </button>
          {current && (
            <>
              <button
                disabled={busy}
                type="submit"
                name="skip"
                className="minor"
              >
                Ikke relevant
              </button>
              <button
                disabled={busy}
                type="button"
                className="ml-auto text-sm text-red-800"
                onClick={() => {
                  if (confirm("Fjerne oppgaven?"))
                    void commit(w.tasks.filter((_, i) => i !== edit));
                }}
              >
                Fjern
              </button>
            </>
          )}
        </div>
      </form>
    </dialog>
  );
}
