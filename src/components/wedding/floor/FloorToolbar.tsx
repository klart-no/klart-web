// Title row of the seating plan: status, undo, print and save.
export default function FloorToolbar({
  status,
  busy,
  canUndo,
  canSave,
  onUndo,
  onSave,
}: {
  status: string;
  busy: boolean;
  canUndo: boolean;
  canSave: boolean;
  onUndo: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <h2 className="mr-auto text-3xl">Bordplan</h2>
      <span role="status">{status}</span>
      <button className="minor" disabled={!canUndo || busy} onClick={onUndo}>
        Angre
      </button>
      <button className="minor" onClick={() => window.print()}>
        Skriv ut
      </button>
      <button className="primary" disabled={busy || !canSave} onClick={onSave}>
        Lagre bordplan
      </button>
    </div>
  );
}
