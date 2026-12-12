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

// The invisible joiner that glues several emoji into one (a family, a flag
// with a colour, a person with a job). Kept only where it follows an emoji,
// so it can't be used to make a blank-looking name or message.
const JOINER = /\p{Join_Control}/u;
const STRAY_JOINER =
  /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Variation_Selector}])\p{Join_Control}/gu;

// One line, no invisible characters, no runs of spaces. Emoji pass through.
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  const text = raw
    .replace(INVISIBLE, (ch) => (JOINER.test(ch) ? ch : " "))
    .replace(STRAY_JOINER, "")
    .replace(/\s+/g, " ")
    .trim();
  // Cut by whole characters, so an emoji is never sliced in half.
  return Array.from(text).slice(0, max).join("").replace(/\p{Join_Control}+$/u, "");
}

// A message that is nothing but a few emoji is shown larger.
const ONLY_EMOJI =
  /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\p{Variation_Selector}\p{Join_Control}\s]+$/u;

export function isEmojiOnly(body: string): boolean {
  return ONLY_EMOJI.test(body) && Array.from(body).length <= 16;
}

// The quick-pick row in the chat box. Anything else can be typed from the
// phone or computer's own emoji keyboard.
export const QUICK_EMOJI = [
  "🔥", "👏", "🥊", "💪", "👊", "🥋", "😂", "😮",
  "😱", "🤯", "😤", "😭", "💀", "👀", "🙌", "🤝",
  "❤️", "💯", "🏆", "👑", "🎉", "🩸", "🔴", "🔵",
];

// Names a viewer could use to pass as the people running the event.
const RESERVED = /combat\s*pro|admin|moderator|official|staff/i;

export function nameProblem(name: string): string | null {
  if (!name) return "Pick a name first.";
  if (RESERVED.test(name)) return "That name is reserved. Pick another.";
  return null;
}
