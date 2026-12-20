export function parseDateOfBirth(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function ageOnDate(dateOfBirth: string, on: Date, timeZone = "UTC"): number {
  const dob = parseDateOfBirth(dateOfBirth);
  if (!dob) return 0;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(on);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const year = read("year");
  const month = read("month");
  const day = read("day");
  let age = year - dob.getUTCFullYear();
  const hadBirthday =
    month > dob.getUTCMonth() + 1 ||
    (month === dob.getUTCMonth() + 1 && day >= dob.getUTCDate());
  if (!hadBirthday) age -= 1;
  return age;
}

export function isAdult(dateOfBirth: string, on: Date, timeZone = "UTC"): boolean {
  return ageOnDate(dateOfBirth, on, timeZone) >= 18;
}
