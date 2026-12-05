// "Beitreten" in the main menu: the room code from what the player typed or pasted (a bare code or an invitation link).
// Room codes are 5 letters (roomFromUrl in net.ts).
export function joinCode(input: string): string | null {
  const text = input.trim();
  const fromLink = text.match(/[?&]room=([A-Za-z]{5})\b/);
  if (fromLink) return fromLink[1].toUpperCase();
  return /^[A-Za-z]{5}$/.test(text) ? text.toUpperCase() : null;
}
