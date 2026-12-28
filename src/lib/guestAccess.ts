/** Sharing rules for both the server and local demo. Dates are Oslo calendar days. */
import { today, type Invite, type Wedding } from "./wedding.ts";

export function albumOpen(
  w: Pick<Wedding, "album_until" | "album_closed">,
  day = today(),
) {
  return !w.album_closed && (w.album_until == null || w.album_until >= day);
}

/** Return only the invitation and numbered seats after RSVP closes.
 * Never spread the database object here. Extra fields may contain private replies.
 */
export function guestView(info: Invite | null, day = today()): Invite | null {
  if (!info?.event_date || day > info.event_date) return null;
  if (info.closed === false && info.deadline && day <= info.deadline)
    return info;
  const { couple, event_date, venue, greeting, invitation, program, deadline } =
    info;
  return {
    couple,
    event_date,
    venue,
    greeting,
    invitation,
    program,
    deadline,
    closed: true,
    guest_name: "gjester",
    attending: null,
    seats: 0,
    note: "",
    chairs: info.chairs?.map(({ person, table, seat }) => ({
      person,
      table,
      seat,
    })),
  };
}
