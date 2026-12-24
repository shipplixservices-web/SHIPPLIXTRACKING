import { NotificationEntry, SenderDetailsInfo } from "../types.js";

export const SENDER_DETAILS_RECORD_ID = "internal-sender-details";

export interface SenderDetailsFormState {
  phoneNumber: string;
  email: string;
  streetAddress: string;
  apartmentSuite: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export function createEmptySenderDetailsForm(
  defaultCountry = "Nigeria"
): SenderDetailsFormState {
  return {
    phoneNumber: "",
    email: "",
    streetAddress: "",
    apartmentSuite: "",
    city: "",
    state: "",
    postalCode: "",
    country: defaultCountry,
  };
}

export function hasAnySenderDetailsInput(form: SenderDetailsFormState): boolean {
  return Boolean(
    form.phoneNumber.trim() ||
      form.email.trim() ||
      form.streetAddress.trim() ||
      form.apartmentSuite.trim() ||
      form.city.trim() ||
      form.state.trim() ||
      form.postalCode.trim()
  );
}

export function getSenderDetails(
  notifications: NotificationEntry[] = []
): SenderDetailsInfo | null {
  const entry = notifications.find(
    (n) => n.id === SENDER_DETAILS_RECORD_ID || n.type === "sender_details"
  );
  const info = entry?.senderDetails;
  if (!info) return null;

  const hasContent = Boolean(
    info.phoneNumber?.trim() ||
      info.email?.trim() ||
      info.streetAddress?.trim() ||
      info.apartmentSuite?.trim() ||
      info.city?.trim() ||
      info.state?.trim() ||
      info.postalCode?.trim() ||
      info.country?.trim()
  );
  return hasContent ? info : null;
}

export function senderDetailsToForm(
  info: SenderDetailsInfo | null,
  defaultCountry = "Nigeria"
): SenderDetailsFormState {
  if (!info) return createEmptySenderDetailsForm(defaultCountry);
  return {
    phoneNumber: info.phoneNumber || "",
    email: info.email || "",
    streetAddress: info.streetAddress || "",
    apartmentSuite: info.apartmentSuite || "",
    city: info.city || "",
    state: info.state || "",
    postalCode: info.postalCode || "",
    country: info.country || defaultCountry,
  };
}

export function validateSenderDetailsForm(
  form: SenderDetailsFormState
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  data?: SenderDetailsInfo;
} {
  const phoneNumber = form.phoneNumber.trim();
  const email = form.email.trim();
  const streetAddress = form.streetAddress.trim();
  const apartmentSuite = form.apartmentSuite.trim();
  const city = form.city.trim();
  const state = form.state.trim();
  const postalCode = form.postalCode.trim();
  const country = form.country.trim();

  const hasAny = Boolean(
    phoneNumber || email || streetAddress || apartmentSuite || city || state || postalCode
  );
  if (!hasAny) {
    return { valid: true, isEmpty: true };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      valid: false,
      isEmpty: false,
      error: "Enter a valid sender email address or leave it blank.",
    };
  }

  return {
    valid: true,
    isEmpty: false,
    data: {
      ...(phoneNumber ? { phoneNumber } : {}),
      ...(email ? { email } : {}),
      ...(streetAddress ? { streetAddress } : {}),
      ...(apartmentSuite ? { apartmentSuite } : {}),
      ...(city ? { city } : {}),
      ...(state ? { state } : {}),
      ...(postalCode ? { postalCode } : {}),
      ...(country ? { country } : {}),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function formatSenderAddressSingleLine(
  info: SenderDetailsInfo | null
): string {
  if (!info) return "";
  const parts: string[] = [];
  if (info.streetAddress?.trim()) parts.push(info.streetAddress.trim());
  if (info.apartmentSuite?.trim()) parts.push(info.apartmentSuite.trim());
  const cityState = [info.city?.trim(), info.state?.trim()].filter(Boolean).join(", ");
  const cityStateZip = [cityState, info.postalCode?.trim()].filter(Boolean).join(" ");
  if (cityStateZip) parts.push(cityStateZip);
  if (info.country?.trim()) parts.push(info.country.trim());
  return parts.join(", ");
}

export function upsertSenderDetailsInNotifications(
  notifications: NotificationEntry[] = [],
  info: SenderDetailsInfo
): NotificationEntry[] {
  const withoutExisting = notifications.filter(
    (n) => n.id !== SENDER_DETAILS_RECORD_ID && n.type !== "sender_details"
  );
  const nowStr = info.updatedAt || new Date().toISOString();
  const record: NotificationEntry = {
    id: SENDER_DETAILS_RECORD_ID,
    timestamp: nowStr,
    type: "sender_details",
    recipient: "internal",
    milestoneName: "Sender Details",
    status: "sent",
    senderDetails: {
      ...info,
      updatedAt: nowStr,
    },
  };
  return [...withoutExisting, record];
}

export function removeSenderDetailsFromNotifications(
  notifications: NotificationEntry[] = []
): NotificationEntry[] {
  return notifications.filter(
    (n) => n.id !== SENDER_DETAILS_RECORD_ID && n.type !== "sender_details"
  );
}
