export const NAME_MAX = 24;
export const BODY_MAX = 300;

// The only columns the public may read. Who sent a message stays private.
export const MESSAGE_COLUMNS = "id, stream_id, name, body, created_at";

export type ChatMessage = {
  id: string;
  stream_id: string;
  name: string;
  body: string;
  created_at: string;
};

// Control characters, invisible formatting characters (zero-width, text
// direction overrides) and line separators.
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

// One line, no invisible characters, no runs of spaces.
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(INVISIBLE, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// Names a viewer could use to pass as the people running the event.
const RESERVED = /combat\s*pro|admin|moderator|official|staff/i;

export function nameProblem(name: string): string | null {
  if (!name) return "Pick a name first.";
  if (RESERVED.test(name)) return "That name is reserved. Pick another.";
  return null;
}
