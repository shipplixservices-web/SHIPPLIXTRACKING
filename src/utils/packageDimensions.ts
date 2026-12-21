import { NotificationEntry, PackageDimensionsInfo } from "../types.js";

export const PACKAGE_DIMENSIONS_RECORD_ID = "internal-package-dimensions";

export interface PackageDimensionsFormState {
  lengthIn: string;
  widthIn: string;
  heightIn: string;
  actualWeightLbs: string;
}

export const EMPTY_PACKAGE_DIMENSIONS_FORM: PackageDimensionsFormState = {
  lengthIn: "",
  widthIn: "",
  heightIn: "",
  actualWeightLbs: "",
};

/**
 * Formats a positive decimal measurement cleanly without trailing zeros.
 * Example: 24 -> "24", 12.5 -> "12.5", 21.4 -> "21.4"
 */
export function formatMeasurement(value?: number): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return "";
  }
  return Number.isInteger(value) ? String(value) : String(parseFloat(value.toFixed(2)));
}

/**
 * Reads the saved internal box dimensions & weight record from a shipment's
 * notifications JSONB array. Returns null if no measurements are saved.
 */
export function getPackageDimensions(
  notifications: NotificationEntry[] = []
): PackageDimensionsInfo | null {
  const entry = notifications.find(
    (n) =>
      n.id === PACKAGE_DIMENSIONS_RECORD_ID ||
      n.type === "package_dimensions"
  );
  const info = entry?.packageDimensions;
  if (!info) return null;

  const hasAny =
    (typeof info.lengthIn === "number" && info.lengthIn > 0) ||
    (typeof info.widthIn === "number" && info.widthIn > 0) ||
    (typeof info.heightIn === "number" && info.heightIn > 0) ||
    (typeof info.actualWeightLbs === "number" && info.actualWeightLbs > 0);

  return hasAny ? info : null;
}

/**
 * Converts saved measurements into controlled form string values.
 */
export function packageDimensionsToForm(
  info: PackageDimensionsInfo | null
): PackageDimensionsFormState {
  if (!info) return { ...EMPTY_PACKAGE_DIMENSIONS_FORM };
  return {
    lengthIn: formatMeasurement(info.lengthIn),
    widthIn: formatMeasurement(info.widthIn),
    heightIn: formatMeasurement(info.heightIn),
    actualWeightLbs: formatMeasurement(info.actualWeightLbs),
  };
}

/**
 * Validates form input strings. Every non-empty value must be a finite positive number (> 0).
 */
export function validatePackageDimensionsForm(
  form: PackageDimensionsFormState
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  data?: PackageDimensionsInfo;
} {
  const parseField = (raw: string, label: string): { value?: number; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      return { error: `${label} must be a positive number.` };
    }
    return { value: parseFloat(num.toFixed(2)) };
  };

  const l = parseField(form.lengthIn, "Length (inches)");
  if (l.error) return { valid: false, isEmpty: false, error: l.error };

  const w = parseField(form.widthIn, "Width (inches)");
  if (w.error) return { valid: false, isEmpty: false, error: w.error };

  const h = parseField(form.heightIn, "Height (inches)");
  if (h.error) return { valid: false, isEmpty: false, error: h.error };

  const wt = parseField(form.actualWeightLbs, "Actual Weight (lbs)");
  if (wt.error) return { valid: false, isEmpty: false, error: wt.error };

  const isEmpty =
    l.value === undefined &&
    w.value === undefined &&
    h.value === undefined &&
    wt.value === undefined;

  if (isEmpty) {
    return { valid: true, isEmpty: true };
  }

  return {
    valid: true,
    isEmpty: false,
    data: {
      ...(l.value !== undefined ? { lengthIn: l.value } : {}),
      ...(w.value !== undefined ? { widthIn: w.value } : {}),
      ...(h.value !== undefined ? { heightIn: h.value } : {}),
      ...(wt.value !== undefined ? { actualWeightLbs: wt.value } : {}),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Formats a compact one-line summary for the Admin Fleet table.
 * Example: "24×16×15 in • 21 lbs"
 */
export function formatPackageDimensionsSummary(
  info: PackageDimensionsInfo
): string {
  const parts: string[] = [];
  const l = formatMeasurement(info.lengthIn);
  const w = formatMeasurement(info.widthIn);
  const h = formatMeasurement(info.heightIn);
  const wt = formatMeasurement(info.actualWeightLbs);

  if (l && w && h) {
    parts.push(`${l}×${w}×${h} in`);
  } else {
    const partial: string[] = [];
    if (l) partial.push(`L:${l}"`);
    if (w) partial.push(`W:${w}"`);
    if (h) partial.push(`H:${h}"`);
    if (partial.length > 0) parts.push(partial.join(" "));
  }

  if (wt) {
    parts.push(`${wt} lbs`);
  }

  return parts.join(" • ");
}

/**
 * Saves or updates the internal package dimensions record inside the existing
 * shipment's notifications array, preserving all existing notification entries.
 */
export function upsertPackageDimensionsInNotifications(
  notifications: NotificationEntry[] = [],
  info: PackageDimensionsInfo
): NotificationEntry[] {
  const withoutExisting = notifications.filter(
    (n) =>
      n.id !== PACKAGE_DIMENSIONS_RECORD_ID &&
      n.type !== "package_dimensions"
  );
  const nowStr = info.updatedAt || new Date().toISOString();
  const record: NotificationEntry = {
    id: PACKAGE_DIMENSIONS_RECORD_ID,
    timestamp: nowStr,
    type: "package_dimensions",
    recipient: "internal",
    milestoneName: "Package Dimensions & Weight",
    status: "sent",
    packageDimensions: {
      ...info,
      updatedAt: nowStr,
    },
  };
  return [...withoutExisting, record];
}

/**
 * Removes the internal package dimensions record from a shipment's notifications
 * array while keeping all email/whatsapp notification entries intact.
 */
export function removePackageDimensionsFromNotifications(
  notifications: NotificationEntry[] = []
): NotificationEntry[] {
  return notifications.filter(
    (n) =>
      n.id !== PACKAGE_DIMENSIONS_RECORD_ID &&
      n.type !== "package_dimensions"
  );
}
