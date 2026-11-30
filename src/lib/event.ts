export const DEFAULT_EVENT_ID = "hellohacks-2026";
export const DEFAULT_EVENT_NAME = "HelloHacks 2026";
export const KICKSTART = {
  eventID: "kickstart",
  year: 2026,
  eventName: "KickStart 2026",
};

/**
 * The event this deployment judges, as the BizTech API keys it: (slug, year).
 * NEXT_PUBLIC_EVENT_ID is `<slug>-<year>`, e.g. `hellohacks-2026`.
 */
export const FALLBACK_EVENT_ID = (
  process.env.NEXT_PUBLIC_EVENT_ID?.trim() || DEFAULT_EVENT_ID
).toLowerCase();
export function parseEventKey(key: string) {
  const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-(\d{4})$/.exec(key);
  if (
    !match ||
    match[1].length > 80 ||
    Number(match[2]) < 2000 ||
    Number(match[2]) > 2100
  )
    return null;
  return { id: match[1], year: Number(match[2]) };
}
export const eventKey = (event: { eventID: string; year: number }) =>
  `${event.eventID}-${event.year}`;

// Initialized once in the browser before any page mounts. Switching events reloads the page,
// so in-flight forms and credentials can never move into another event's scope.
export let EVENT_ID = FALLBACK_EVENT_ID;
export let EVENT = parseEventKey(EVENT_ID) || parseEventKey(DEFAULT_EVENT_ID)!;
export function initializeEvent(key: string) {
  const parsed = parseEventKey(key);
  if (!parsed) throw new Error("Invalid event ID.");
  EVENT_ID = key;
  EVENT = parsed;
}
export function fallbackEventName() {
  if (EVENT_ID === DEFAULT_EVENT_ID) return DEFAULT_EVENT_NAME;
  if (isKickStart()) return `KickStart ${EVENT.year}`;
  return `${EVENT.id.replace(/-/g, " ")} ${EVENT.year}`;
}

export const isKickStart = (id = EVENT.id) => id === KICKSTART.eventID;
export const isProductPlus = (id = EVENT.id) => id === "product-plus";

// Keep the API's round keys stable. Product+ uses its first round for semifinals.
export function roundLabel(round: "prelim" | "finals", id = EVENT.id) {
  return round === "finals"
    ? "Finals"
    : isProductPlus(id)
      ? "Semifinals"
      : "Preliminary";
}

export function getEventInitials(name: string) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word && !/^\d+$/.test(word));

  const initials = words
    .map((word) => word[0]?.toUpperCase() || "")
    .join("")
    .slice(0, 2);

  return initials || "EV";
}
