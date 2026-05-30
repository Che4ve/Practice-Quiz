import { ROOM_CODE_LENGTH } from "@quiz/shared";

const ROOM_CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateRoomCode(existingCodes: ReadonlySet<string>, random = Math.random): string {
  for (let attempt = 0; attempt < 10_000; attempt += 1) {
    const code = Array.from({ length: ROOM_CODE_LENGTH }, () => {
      const index = Math.floor(random() * ROOM_CODE_ALPHABET.length);

      return ROOM_CODE_ALPHABET[index] ?? "A";
    }).join("");

    if (!existingCodes.has(code)) {
      return code;
    }
  }

  throw new Error("Unable to generate unique room code");
}
