/** Validate pasted rows and select the best initial channel after a successful import. */
import { batchLimit, recipient } from "@/lib/invitations";
import ContactGrid, { blank } from "../ContactGrid";
import type { InvitationFlow, InvitationProps } from "./useInvitationFlow";
type Props = Pick<InvitationProps, "guests" | "add" | "busy"> & {
  flow: InvitationFlow;
};
export default function AddRecipients({ flow, guests, add, busy }: Props) {
  const {
    groupName,
    setGroupName,
    groups,
    input,
    setContacts,
    errors,
    reading,
    setReading,
    rows,
    setGroup,
    setChannel,
    setReminder,
    setSelected,
    setStep,
    setNotice,
  } = flow;
  return (
    <div className="grid min-w-0 gap-3">
      <label className="max-w-sm">
        Gruppe for nye gjester (valgfritt)
        <input
          list="grupper"
          placeholder="F.eks. Familie"
          value={groupName}
          maxLength={60}
          onChange={(e) => setGroupName(e.target.value)}
        />
        <datalist id="grupper">
          {groups.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <ContactGrid
        cells={input}
        update={setContacts}
        errors={errors}
        busy={busy}
        loading={reading}
        wait={setReading}
      />
      {rows.length + guests.length > 1000 && (
        <p>Maks 1 000 invitasjoner per bryllup.</p>
      )}
      <button
        className="primary justify-self-start"
        disabled={
          busy ||
          reading ||
          !rows.length ||
          errors.length > 0 ||
          rows.length + guests.length > 1000
        }
        onClick={async () => {
          const next = rows.map((r) => ({
            ...r,
            circle: groupName.trim(),
            id: crypto.randomUUID(),
            token: crypto.randomUUID(),
            attending: null,
            seats: 1,
            note: "",
          }));
          if (await add(next)) {
            const use =
              next.filter((g) => g.phone).length >=
              next.filter((g) => g.email).length
                ? "sms"
                : "email";
            setGroup(groupName.trim());
            setGroupName("");
            setChannel(use);
            setReminder(false);
            setSelected(
              next
                .filter((g) => recipient(g, use))
                .slice(0, batchLimit)
                .map((g) => g.id),
            );
            setContacts(Array.from({ length: 3 }, blank));
            setStep("select");
            setNotice(
              next.length + " lagt til. Sjekk utvalget før du fortsetter.",
            );
          }
        }}
      >
        Legg til {rows.length} gjester
      </button>
    </div>
  );
}
