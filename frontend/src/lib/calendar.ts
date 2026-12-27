/**
 * iCalendar (.ics) file generator for exporting connection plans.
 * Produces a valid RFC 5545 calendar file that can be imported into
 * Google Calendar, Outlook, Apple Calendar, etc.
 */

export interface CalendarEventParams {
  title: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  location?: string;
}

/**
 * Escapes a string for iCalendar format (RFC 5545).
 * Reserved characters: ; , \n are escaped with backslash.
 */
function icalEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Converts a date/time to iCalendar UTC format (YYYYMMDDTHHMMSSZ).
 * Assumes input is in local time and converts to UTC by appending Z.
 * For simplicity, we treat the input as floating time (no timezone).
 */
function toIcalDate(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/**
 * Generates an iCalendar (.ics) file content string for a connection plan.
 */
export function generateICS(params: CalendarEventParams): string {
  const start = toIcalDate(params.startDate, params.startTime);
  const end = toIcalDate(params.startDate, params.endTime);
  const uid = `connectsafe-${Date.now()}@connectsafe.app`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ConnectSafe//Connection Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icalEscape(params.title)}`,
    `DESCRIPTION:${icalEscape(params.description)}`,
    params.location ? `LOCATION:${icalEscape(params.location)}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n") + "\r\n";
}

/**
 * Downloads an .ics file to the user's browser.
 */
export function downloadICS(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
