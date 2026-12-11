import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingFallback, BookingFlow } from "@/components/booking/BookingFlow";

export const metadata: Metadata = {
  title: "Book your experience",
  description: "Choose an experience, shape the details and send your booking request.",
};

export default function BookPage() {
  return (
    <Suspense fallback={<BookingFallback />}>
      <BookingFlow />
    </Suspense>
  );
}
