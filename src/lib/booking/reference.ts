// Crockford-style alphabet: no 0/O, 1/I/L ambiguity when read over the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * Human-friendly reference, e.g. WL-7K3QX9.
 * Generated server-side by submitBooking and stored under a UNIQUE constraint (collisions retried).
 */
export function createReference(prefix = "WL", length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return `${prefix}-${out}`;
}
