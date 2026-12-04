import type { Metadata } from "next";
import Masterclass from "./Masterclass";
import BookingEmbed from "@/components/BookingEmbed";

export const metadata: Metadata = {
  title: "Learn How To Train Your Dog With Jas Leverette",
  description:
    "Teach your dog to listen, at home and on walks. Join Jas Leverette's free live Cali K9® masterclass to build focus, communicate clearly, and plan your next training step. Includes the 50-Step Roadmap.",
  // Funnel page. Keep out of search while in review.
  robots: { index: false, follow: false },
};

// Registration is the GHL "Cali K9 Masterclass Live" calendar (Saturdays at
// noon Pacific). Scheduling link:
// https://api.leadconnectorhq.com/widget/bookings/calik9-masterclass-live
const CALENDAR_ID = "MisJ00CWepUJC1Zqo3im";

function CalendarRegistration() {
  return (
    <div className="bg-white/[0.07] border border-white/[0.15] rounded-xl p-7 max-md:p-4">
      <div className="font-ui text-base font-bold tracking-[2px] uppercase text-white/85 mb-3 text-center">
        Pick Your Saturday &amp; Reserve Your Seat
      </div>
      <div className="bg-white rounded-lg overflow-hidden">
        <BookingEmbed
          src={`https://api.leadconnectorhq.com/widget/booking/${CALENDAR_ID}`}
          id={`${CALENDAR_ID}_1796425202971`}
          title="Reserve your free masterclass seat"
        />
      </div>
    </div>
  );
}

export default function FreeMasterclassPage() {
  return <Masterclass focused registration={<CalendarRegistration />} />;
}
