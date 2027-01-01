// The Elite in-person package (24 sessions) and the GHL calendars behind it.
// Change calendars, counts, or rules here; the page and API follow.

export type SessionType = "kickstart" | "beginner" | "private" | "semi" | "group" | "intermediate";
export type LocationId = "san-jose" | "san-leandro" | "los-angeles";

export const TIMEZONE = "America/Los_Angeles";

export const LOCATIONS: Record<LocationId, { name: string; area: string }> = {
  "san-jose": { name: "Bay Area", area: "South Bay" },
  "san-leandro": { name: "San Leandro", area: "East Bay" },
  "los-angeles": { name: "Los Angeles", area: "North Hollywood" },
};

type CalendarRef = {
  id: string;
  /** Shown next to the time, e.g. the trainer's name. */
  label?: string;
  /** Label for one time slot, or null to hide it. weekday is "Sat", hour is 0-23, Pacific. */
  slot?: (weekday: string, hour: number) => string | null;
};

export type TypeConfig = {
  name: string;
  /** How many the package includes. */
  total: number;
  /** One of the 24 package sessions (the Kickstart Call is extra). */
  inPackage: boolean;
  /** Video sessions get a Join button that records attendance. */
  video: boolean;
  /** What must be finished before booking: every beginner Zoom, or also every private and semi-private session. */
  needs: null | "zooms" | "sessions";
  /** Needs a facility, and follows the 48-hour change policy. */
  inPerson: boolean;
  calendars: CalendarRef[] | Record<LocationId, CalendarRef[]>;
  /** Not offered for booking, but existing bookings here still count. */
  alsoCount?: string[];
};

export const TYPES: Record<SessionType, TypeConfig> = {
  kickstart: {
    name: "Kickstart Call", total: 1, inPackage: false, video: true, needs: null, inPerson: false,
    calendars: [{ id: "DClL2ze3Tk52NuZSpuwx" }],
  },
  beginner: {
    name: "Beginner Zoom", total: 4, inPackage: true, video: true, needs: null, inPerson: false,
    calendars: [{ id: "dPWLGSsa7WKuc19LpQq8" }],
  },
  private: {
    name: "Private Session", total: 2, inPackage: true, video: false, needs: "zooms", inPerson: true,
    calendars: {
      "san-jose": [{ id: "RtMm65TckjvzrclgBsV0", label: "Hamzah" }, { id: "MuhzHNhenSRWVGJ8Vsip", label: "Jen" }],
      "san-leandro": [{ id: "DgZ6gelRbjTR9KlS1ryJ", label: "Hamzah" }],
      "los-angeles": [{ id: "hORPpvAYHWr6rVyICmga", label: "Devin" }, { id: "I5LZhK0mCIBlQZWZDwHC", label: "Candace" }],
    },
    // Troy, Damola, Jason (Miami)
    alsoCount: ["Ozm1gJXKBGp1ab2mOLGv", "2WxobVluYCb3dGoMMwgQ", "78EqJYEHCYkLydeCwTYE"],
  },
  semi: {
    name: "Semi-Private Session", total: 6, inPackage: true, video: false, needs: "zooms", inPerson: true,
    calendars: {
      "san-jose": [
        { id: "t7PFnBYJlOLxdYDLPgvL", label: "Hamzah" },
        // Troy: Saturdays 10 AM to 5 PM, so the last start is 4 PM.
        { id: "gUKbTBiEEmJgX3r84GCA", slot: (day, hour) => (day === "Sat" && hour >= 10 && hour < 17 ? "Troy" : null) },
      ],
      "san-leandro": [{ id: "RK6iBh9re6iLz2ivYixf", label: "Hamzah" }],
      "los-angeles": [{ id: "odcdJQPJUYwMOVgwuPqI" }],
    },
    // New York, Miami
    alsoCount: ["2MqlIYe7qcB4N6kQ1m48", "sLdFkAztqZbsCKN2ldYh"],
  },
  group: {
    name: "Group Class", total: 8, inPackage: true, video: false, needs: "sessions", inPerson: true,
    // 9 AM is the Advanced class everywhere: clients join it only once a trainer
    // promotes them, so it is not offered here.
    calendars: {
      // San Jose is Saturdays only; Sundays are all in San Leandro.
      "san-jose": [{ id: "SyYdPgMzMMKcEvO1FQXx", slot: (day, hour) => (day === "Sat" && hour === 11 ? "Beginner" : null) }],
      "san-leandro": [{ id: "bMCvJDWvrfis0IVbGngg", slot: (day, hour) => (day === "Sun" && hour === 11 ? "Beginner" : null) }],
      "los-angeles": [{ id: "NRLo7QR3kejmfhhXsOAy", slot: (day, hour) => (day === "Sat" && hour === 10 ? "Beginner" : null) }],
    },
    alsoCount: ["B1VWp5oGXmlGVaMqFlNN", "ybkTazGWxepyoHgb698z"], // New York, Miami
  },
  intermediate: {
    name: "Intermediate Zoom", total: 4, inPackage: true, video: true, needs: "zooms", inPerson: false,
    calendars: [{ id: "5NDLuHp6vvVtfo6VPUxM" }],
  },
};

export const TYPE_IDS = Object.keys(TYPES) as SessionType[];
export const isType = (v: unknown): v is SessionType => typeof v === "string" && Object.hasOwn(TYPES, v);
export const isLocation = (v: unknown): v is LocationId => typeof v === "string" && Object.hasOwn(LOCATIONS, v);

/**
 * false: clients email HELP_EMAIL to cancel or reschedule, so the team can see who
 * keeps changing sessions. true: Cancel and Reschedule buttons on the page.
 */
export const CLIENTS_CAN_CHANGE: boolean = false;
/** calik9.com/company-policies: 48 hours notice to cancel or move a session. */
export const CHANGE_NOTICE_HOURS = 48;
/** The Join button opens this long before class and stays until it ends. */
export const JOIN_OPENS_MINUTES = 15;

export const TAGS = {
  /** Access to the page. Remove it from a contact to switch their link off. Adding it can trigger the welcome email. */
  access: "elite-portal",
  /** Added when all beginner Zooms are attended. Staff can add it by hand to unlock someone early. */
  unlocked: "elite-inperson-unlocked",
  /** Staff can add this by hand to open group classes early. */
  groupsUnlocked: "elite-groups-unlocked",
};

/** Where clients send scheduling questions. */
export const HELP_EMAIL = "training@calik9.com";

export const FIELDS = {
  link: "Elite Portal Link",
  location: "Elite Portal Location",
  enrolledAt: "Elite Portal Enrolled At",
};

/** Paste the online training login page here to show a button. */
export const ONLINE_TRAINING_URL: string | null = null;

export function bookable(type: SessionType, location: LocationId | null): CalendarRef[] {
  const c = TYPES[type].calendars;
  if (Array.isArray(c)) return c;
  return location ? c[location] : [];
}

export function typeOfCalendar(calendarId: string): SessionType | null {
  for (const type of TYPE_IDS) {
    const t = TYPES[type];
    const all = Array.isArray(t.calendars) ? t.calendars : Object.values(t.calendars).flat();
    if (all.some((c) => c.id === calendarId) || t.alsoCount?.includes(calendarId)) return type;
  }
  return null;
}
