// Event types are stored in Norwegian ("Bryllup") and used as filter values.
// `isEvent` tells whether the dictionary has a name for one, so the page can show
// it in the chosen language and fall back to the stored name for any other.
export const eventTypes = [
  "Bryllup",
  "Bursdag",
  "Firmafest",
  "Konfirmasjon",
  "Forlovelse",
  "Familie",
] as const;
export type EventType = (typeof eventTypes)[number];
export function isEvent(value: string): value is EventType {
  return (eventTypes as readonly string[]).includes(value);
}
