export function getClientTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function toIsoTimestamp(input?: string | null, defaultTime = "12:00:00"): string | undefined {
  if (!input || !input.trim()) {
    return undefined;
  }
  const trimmed = input.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T${defaultTime}`
    : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return parsed.toISOString();
}

export function toDateInputValue(isoOrDate?: string | null): string {
  if (!isoOrDate) return "";
  return isoOrDate.split("T")[0];
}
