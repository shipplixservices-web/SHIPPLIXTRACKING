import { NotificationEntry, ReceiverAddressInfo } from "../types.js";

export const RECEIVER_ADDRESS_RECORD_ID = "internal-receiver-address";

export interface ReceiverAddressFormState {
  streetAddress: string;
  apartmentSuite: string;
  additionalInfo: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  email: string;
}

export const US_STATES: string[] = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
  "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia",
  "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
  "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
  "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire",
  "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota",
  "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
  "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
  "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
];

export const COMMON_COUNTRIES: string[] = [
  "United States",
  "United Kingdom",
  "Canada",
  "Nigeria",
  "Germany",
  "France",
  "Netherlands",
  "Ireland",
  "South Africa",
  "United Arab Emirates",
];

/**
 * Creates an empty address form, optionally pre-filled with a destination country.
 */
export function createEmptyReceiverAddressForm(
  defaultCountry = "United States"
): ReceiverAddressFormState {
  return {
    streetAddress: "",
    apartmentSuite: "",
    additionalInfo: "",
    city: "",
    state: "",
    postalCode: "",
    country: defaultCountry,
    email: "",
  };
}

/**
 * Returns true when the entered country represents the United States.
 */
export function isUnitedStatesCountry(country?: string): boolean {
  if (!country) return false;
  const normalized = country.trim().toLowerCase();
  return (
    normalized === "united states" ||
    normalized === "united states of america" ||
    normalized === "usa" ||
    normalized === "us" ||
    normalized === "u.s." ||
    normalized === "u.s.a."
  );
}

/**
 * Returns true if any non-country address field has user input.
 */
export function hasAnyAddressInput(form: ReceiverAddressFormState): boolean {
  return Boolean(
    form.streetAddress.trim() ||
      form.apartmentSuite.trim() ||
      form.additionalInfo.trim() ||
      form.city.trim() ||
      form.state.trim() ||
      form.postalCode.trim() ||
      form.email.trim()
  );
}

/**
 * Reads the saved internal receiver delivery address from a shipment's
 * notifications JSONB array, or null if none is saved.
 */
export function getReceiverAddress(
  notifications: NotificationEntry[] = []
): ReceiverAddressInfo | null {
  const entry = notifications.find(
    (n) =>
      n.id === RECEIVER_ADDRESS_RECORD_ID || n.type === "receiver_address"
  );
  const addr = entry?.receiverAddress;
  if (!addr) return null;

  const hasContent = Boolean(
    addr.streetAddress?.trim() ||
      addr.city?.trim() ||
      addr.state?.trim() ||
      addr.postalCode?.trim()
  );

  return hasContent ? addr : null;
}

/**
 * Converts a saved ReceiverAddressInfo into controlled form string values.
 */
export function receiverAddressToForm(
  addr: ReceiverAddressInfo | null,
  defaultCountry = "United States"
): ReceiverAddressFormState {
  if (!addr) return createEmptyReceiverAddressForm(defaultCountry);
  return {
    streetAddress: addr.streetAddress || "",
    apartmentSuite: addr.apartmentSuite || "",
    additionalInfo: addr.additionalInfo || "",
    city: addr.city || "",
    state: addr.state || "",
    postalCode: addr.postalCode || "",
    country: addr.country || defaultCountry,
    email: addr.email || "",
  };
}

/**
 * Validates receiver address details.
 * - Apartment/suite and additional info are always optional.
 * - Enforces US ZIP format (12345 or 12345-6789) only for United States addresses.
 * - Accepts valid international postal codes without applying US formatting rules.
 */
export function validateReceiverAddressForm(
  form: ReceiverAddressFormState,
  options: {
    requireAddress?: boolean;
    receiverName?: string;
    requireReceiverName?: boolean;
  } = {}
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  data?: ReceiverAddressInfo;
} {
  const { requireAddress = false, receiverName, requireReceiverName = false } = options;

  if (requireReceiverName && !receiverName?.trim()) {
    return {
      valid: false,
      isEmpty: false,
      error: "Receiver name is required.",
    };
  }

  const anyEntered = hasAnyAddressInput(form);
  if (!anyEntered && !requireAddress) {
    return { valid: true, isEmpty: true };
  }

  const streetAddress = form.streetAddress.trim();
  const apartmentSuite = form.apartmentSuite.trim();
  const additionalInfo = form.additionalInfo.trim();
  const city = form.city.trim();
  const state = form.state.trim();
  const postalCode = form.postalCode.trim();
  const country = form.country.trim();
  const email = (form.email || "").trim();

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      valid: false,
      isEmpty: false,
      error: "Enter a valid receiver email address or leave it blank.",
    };
  }

  if (!streetAddress) {
    return {
      valid: false,
      isEmpty: false,
      error: "Street Address / House Number is required.",
    };
  }
  if (!city) {
    return { valid: false, isEmpty: false, error: "City is required." };
  }
  if (!state) {
    return {
      valid: false,
      isEmpty: false,
      error: isUnitedStatesCountry(country)
        ? "State is required for US delivery addresses."
        : "State / Province / Region is required.",
    };
  }
  if (!country) {
    return { valid: false, isEmpty: false, error: "Country is required." };
  }
  if (!postalCode) {
    return {
      valid: false,
      isEmpty: false,
      error: isUnitedStatesCountry(country)
        ? "ZIP Code is required for US delivery addresses."
        : "ZIP / Postal Code is required.",
    };
  }

  if (isUnitedStatesCountry(country)) {
    const usZipRegex = /^\d{5}(-\d{4})?$/;
    if (!usZipRegex.test(postalCode)) {
      return {
        valid: false,
        isEmpty: false,
        error: "Enter a valid US ZIP code (e.g. 19973 or 19973-1234).",
      };
    }
  } else {
    // Flexible international postal code validation (does not impose US format)
    const intlPostalRegex = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,14}$/;
    if (!intlPostalRegex.test(postalCode)) {
      return {
        valid: false,
        isEmpty: false,
        error: "Enter a valid postal code (2 to 15 letters, numbers, spaces, or hyphens).",
      };
    }
  }

  return {
    valid: true,
    isEmpty: false,
    data: {
      streetAddress,
      ...(apartmentSuite ? { apartmentSuite } : {}),
      ...(additionalInfo ? { additionalInfo } : {}),
      city,
      state,
      postalCode: isUnitedStatesCountry(country)
        ? postalCode
        : postalCode.toUpperCase(),
      country,
      ...(email ? { email } : {}),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Formats a compact badge label for the Admin Fleet table.
 * Example: "Seaford, Delaware 19973"
 */
export function formatReceiverAddressBadge(addr: ReceiverAddressInfo): string {
  const locationParts: string[] = [];
  if (addr.city) locationParts.push(addr.city);
  if (addr.state) locationParts.push(addr.state);
  const cityState = locationParts.join(", ");
  if (cityState && addr.postalCode) {
    return `${cityState} ${addr.postalCode}`;
  }
  return cityState || addr.postalCode || addr.country || "";
}

/**
 * Formats the complete structured receiver address as copyable plain text
 * suitable for domestic shipping label portals (FedEx, UPS, USPS).
 */
export function formatReceiverAddressForCopy(
  receiverName: string,
  phoneNumber: string | undefined,
  addr: ReceiverAddressInfo
): string {
  const lines: string[] = [];
  if (receiverName.trim()) lines.push(receiverName.trim());
  if (phoneNumber?.trim()) lines.push(phoneNumber.trim());
  lines.push(addr.streetAddress);
  if (addr.apartmentSuite?.trim()) lines.push(addr.apartmentSuite.trim());
  const cityStateZip = [addr.city, addr.state].filter(Boolean).join(", ");
  lines.push(
    addr.postalCode ? `${cityStateZip} ${addr.postalCode}`.trim() : cityStateZip
  );
  lines.push(addr.country);
  if (addr.additionalInfo?.trim()) lines.push(`Note: ${addr.additionalInfo.trim()}`);
  return lines.join("\n");
}

/**
 * Saves or updates the internal receiver address inside the shipment's
 * notifications JSONB array, preserving email/whatsapp and package_dimensions records.
 */
export function upsertReceiverAddressInNotifications(
  notifications: NotificationEntry[] = [],
  addr: ReceiverAddressInfo
): NotificationEntry[] {
  const withoutExisting = notifications.filter(
    (n) =>
      n.id !== RECEIVER_ADDRESS_RECORD_ID && n.type !== "receiver_address"
  );
  const nowStr = addr.updatedAt || new Date().toISOString();
  const record: NotificationEntry = {
    id: RECEIVER_ADDRESS_RECORD_ID,
    timestamp: nowStr,
    type: "receiver_address",
    recipient: "internal",
    milestoneName: "Receiver Delivery Address",
    status: "sent",
    receiverAddress: {
      ...addr,
      updatedAt: nowStr,
    },
  };
  return [...withoutExisting, record];
}

/**
 * Removes the internal receiver address from a shipment's notifications array
 * while preserving all email/whatsapp and package_dimensions records.
 */
export function removeReceiverAddressFromNotifications(
  notifications: NotificationEntry[] = []
): NotificationEntry[] {
  return notifications.filter(
    (n) =>
      n.id !== RECEIVER_ADDRESS_RECORD_ID && n.type !== "receiver_address"
  );
}
