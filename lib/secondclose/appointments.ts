import type { Config } from "./config";

export type Appointment = {
  id: string;
  calendarId: string;
  status: string;
  startTime: Date | null;
  assignedUserId: string | null;
  deleted: boolean;
};

export type MatchResult =
  | { kind: "matched"; appointment: Appointment }
  | { kind: "none" }
  | { kind: "ambiguous" };

const NOT_HELD = new Set(["cancelled", "canceled", "noshow", "no_show", "no-show", "invalid"]);

/** The evaluation appointment this call belongs to: right calendar, not cancelled, close enough in time. */
export function matchAppointment(
  appointments: Appointment[],
  callStart: Date | null,
  cfg: Pick<Config, "calendarIds" | "matchBeforeMinutes" | "matchAfterMinutes">,
): MatchResult {
  if (!callStart) return { kind: "none" };
  const fits = appointments
    .filter((a) => cfg.calendarIds.includes(a.calendarId) && !a.deleted && a.startTime && !NOT_HELD.has(a.status.toLowerCase()))
    .map((a) => ({ a, late: (callStart.getTime() - a.startTime!.getTime()) / 60_000 }))
    .filter(({ late }) => late >= -cfg.matchBeforeMinutes && late <= cfg.matchAfterMinutes)
    .sort((x, y) => Math.abs(x.late) - Math.abs(y.late));
  if (!fits.length) return { kind: "none" };
  if (fits[1] && Math.abs(fits[1].late) - Math.abs(fits[0].late) < 5) return { kind: "ambiguous" };
  return { kind: "matched", appointment: fits[0].a };
}
