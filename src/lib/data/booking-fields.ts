import "server-only";
import { asc } from "drizzle-orm";
import { cacheTag } from "next/cache";
import { getDb } from "@/db";
import { bookingFields } from "@/db/schema";

/** Every field definition, disabled ones included; callers narrow with `fieldsFor`. */
export async function getBookingFields() {
  "use cache";
  cacheTag("booking-fields");
  return (await getDb()).select().from(bookingFields).orderBy(asc(bookingFields.position), asc(bookingFields.id));
}
