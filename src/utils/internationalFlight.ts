import {
  AirlineName,
  INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
  InternationalFlightInfo,
  MILESTONES,
  MilestoneHistoryEntry,
  Shipment,
} from "../types.js";
import { sanitizeHttpsUrl } from "./thirdPartyCarrier.ts";

export const AIRLINE_OPTIONS: AirlineName[] = [
  "Delta Air Lines",
  "Turkish Airlines",
  "Lufthansa Cargo",
  "British Airways",
  "KLM Cargo",
  "Qatar Airways Cargo",
  "Emirates SkyCargo",
  "Ethiopian Airlines Cargo",
  "Air France KLM Martinair Cargo",
  "United Cargo",
  "Virgin Atlantic",
  "Kenya Airways Cargo",
  "Air Canada Cargo",
  "Brussels Airlines",
  "Swiss WorldCargo",
  "Singapore Airlines Cargo",
  "Qatar Airways",
  "Other",
];

/**
 * Verified official cargo tracking destinations for each supported airline.
 */
export const OFFICIAL_AIRLINE_TRACKING_URLS: Partial<Record<AirlineName, string>> = {
  "Delta Air Lines": "https://www.deltacargo.com/Cargo/pages/gbl/tracking.jsf",
  "Turkish Airlines": "https://www.turkishcargo.com/en/cargo-tracking",
  "Lufthansa Cargo": "https://www.lufthansa-cargo.com/web/guest/track",
  "British Airways": "https://www.iagcargo.com/",
  "KLM Cargo": "https://www.afklcargo.com/",
  "Qatar Airways Cargo": "https://www.qrcargo.com/",
  "Emirates SkyCargo": "https://www.skycargo.com/",
  "Ethiopian Airlines Cargo": "https://cargo.ethiopianairlines.com/my-cargo/track-your-shipment",
  "Air France KLM Martinair Cargo": "https://www.afklcargo.com/",
  "United Cargo": "https://www.unitedcargo.com/",
  "Virgin Atlantic": "https://www.virginatlanticcargo.com/",
  "Kenya Airways Cargo": "https://www.kqcargo.com/",
  "Air Canada Cargo": "https://www.aircanada.com/cargo/tracking",
  "Brussels Airlines": "https://www.brusselsairlines.com/",
  "Swiss WorldCargo": "https://www.swissworldcargo.com/",
  "Singapore Airlines Cargo": "https://www.siacargo.com/",
  "Qatar Airways": "https://www.qrcargo.com/",
};

export interface ConsolidatedMawbGroup {
  mawbKey: string;
  mawbNumber: string;
  consolidationGroupId?: string;
  airlineName: AirlineName;
  displayAirlineName: string;
  flightNumber?: string;
  originAirport?: string;
  destinationAirport?: string;
  scheduledDepartureDate?: string;
  actualDepartureDate?: string;
  departureConfirmed: boolean;
  info: InternationalFlightInfo;
  trackingNumbers: string[];
  shipments: Shipment[];
}

/**
 * Normalizes a Master Air Waybill number for grouping consolidated shipments
 * without altering the displayed reference format.
 */
export function normalizeMawbKey(mawb?: string): string {
  if (!mawb) return "";
  return mawb.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Generates a lightweight unique group ID for a consolidated MAWB record.
 */
export function createConsolidationGroupId(mawbNumber: string): string {
  const clean = normalizeMawbKey(mawbNumber).replace(/[^A-Z0-9-]/g, "");
  return `mawb-${clean || "group"}-${Date.now().toString(36)}`;
}

/**
 * Returns the saved international flight record from a shipment's milestone
 * history (including pre-departure records for Admin use), or null if none exists.
 */
export function getInternationalFlightInfo(
  milestoneHistory: MilestoneHistoryEntry[] = []
): InternationalFlightInfo | null {
  const entry = milestoneHistory.find(
    (h) => h.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
  );
  const info = entry?.internationalFlight;
  if (!info || !info.airlineName || !info.mawbNumber?.trim()) {
    return null;
  }
  return info;
}

/**
 * Returns true if the International Departure milestone entry is a placeholder
 * saved before departure was officially confirmed.
 */
export function isFlightInfoPreDepartureOnly(
  milestoneHistory: MilestoneHistoryEntry[] = []
): boolean {
  const entry = milestoneHistory.find(
    (h) => h.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
  );
  return Boolean(entry?.flightInfoOnly);
}

/**
 * Strictly determines whether international flight & MAWB details may be shown
 * to the customer. Prevents premature departure confirmation before the admin
 * confirms actual departure on the International Departure milestone.
 */
export function shouldShowInternationalFlightToCustomer(
  currentMilestoneIndex: number,
  milestoneHistory: MilestoneHistoryEntry[] = []
): InternationalFlightInfo | null {
  if (currentMilestoneIndex < INTERNATIONAL_DEPARTURE_MILESTONE_INDEX) {
    return null;
  }

  const entry = milestoneHistory.find(
    (h) => h.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
  );
  if (!entry || entry.flightInfoOnly) {
    return null;
  }

  const info = entry.internationalFlight;
  if (!info || !info.airlineName || !info.mawbNumber?.trim()) {
    return null;
  }

  // Never show as departed until admin confirms actual departure and sets a departure date
  if (!info.departureConfirmed || !info.actualDepartureDate?.trim()) {
    return null;
  }

  return info;
}

/**
 * Returns the human-readable airline name for display.
 */
export function getDisplayAirlineName(info: InternationalFlightInfo): string {
  if (info.airlineName === "Other" && info.customAirlineName?.trim()) {
    return info.customAirlineName.trim();
  }
  return info.airlineName;
}

/**
 * Resolves the external cargo tracking URL. Uses a validated admin-provided
 * https:// URL when supplied, otherwise falls back to the airline's official
 * cargo tracking destination.
 */
export function getAirlineTrackingUrl(
  info: InternationalFlightInfo
): string | null {
  const customSafeUrl = sanitizeHttpsUrl(info.trackingUrl);
  if (customSafeUrl) return customSafeUrl;
  return OFFICIAL_AIRLINE_TRACKING_URLS[info.airlineName] || null;
}

/**
 * Formats a YYYY-MM-DD date string cleanly without UTC timezone shifting.
 */
export function formatFlightDate(dateStr?: string): string {
  if (!dateStr || !dateStr.trim()) return "Not specified";
  const parts = dateStr.trim().split("T")[0].split("-");
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    if (
      !Number.isNaN(year) &&
      !Number.isNaN(day) &&
      monthIdx >= 0 &&
      monthIdx < 12
    ) {
      return `${day} ${months[monthIdx]} ${year}`;
    }
  }
  return dateStr;
}

/**
 * Groups shipments by consolidated MAWB reference so administrators can manage
 * one airline cargo record across multiple customer Shipplix AWBs.
 */
export function getConsolidatedMawbGroups(
  shipments: Shipment[] = []
): ConsolidatedMawbGroup[] {
  const map = new Map<string, ConsolidatedMawbGroup>();

  for (const shipment of shipments) {
    const info = getInternationalFlightInfo(shipment.milestoneHistory);
    if (!info) continue;

    const mawbKey = normalizeMawbKey(info.mawbNumber);
    if (!mawbKey) continue;

    const existing = map.get(mawbKey);
    if (existing) {
      existing.trackingNumbers.push(shipment.trackingNumber);
      existing.shipments.push(shipment);
      // Keep the most recently updated flight metadata as the canonical display
      const existingTime = existing.info.updatedAt ? Date.parse(existing.info.updatedAt) : 0;
      const candidateTime = info.updatedAt ? Date.parse(info.updatedAt) : 0;
      if (candidateTime >= existingTime) {
        existing.info = info;
        existing.airlineName = info.airlineName;
        existing.displayAirlineName = getDisplayAirlineName(info);
        existing.flightNumber = info.flightNumber;
        existing.originAirport = info.originAirport;
        existing.destinationAirport = info.destinationAirport;
        existing.scheduledDepartureDate = info.scheduledDepartureDate;
        existing.actualDepartureDate = info.actualDepartureDate;
        existing.departureConfirmed = Boolean(info.departureConfirmed);
        existing.consolidationGroupId = info.consolidationGroupId || existing.consolidationGroupId;
      }
    } else {
      map.set(mawbKey, {
        mawbKey,
        mawbNumber: info.mawbNumber.trim(),
        consolidationGroupId: info.consolidationGroupId,
        airlineName: info.airlineName,
        displayAirlineName: getDisplayAirlineName(info),
        flightNumber: info.flightNumber,
        originAirport: info.originAirport,
        destinationAirport: info.destinationAirport,
        scheduledDepartureDate: info.scheduledDepartureDate,
        actualDepartureDate: info.actualDepartureDate,
        departureConfirmed: Boolean(info.departureConfirmed),
        info,
        trackingNumbers: [shipment.trackingNumber],
        shipments: [shipment],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const timeA = a.info.updatedAt ? Date.parse(a.info.updatedAt) : 0;
    const timeB = b.info.updatedAt ? Date.parse(b.info.updatedAt) : 0;
    return timeB - timeA;
  });
}

/**
 * Strips any customer-specific or unsafe fields and normalizes an
 * InternationalFlightInfo record before saving to milestone history.
 */
export function normalizeInternationalFlightInfo(
  info: InternationalFlightInfo
): InternationalFlightInfo {
  const safeCustomUrl = sanitizeHttpsUrl(info.trackingUrl);
  const actualDepartureDate = info.actualDepartureDate?.trim() || undefined;
  const departureConfirmed = Boolean(info.departureConfirmed && actualDepartureDate);

  return {
    airlineName: info.airlineName,
    mawbNumber: info.mawbNumber.trim(),
    ...(info.airlineName === "Other" && info.customAirlineName?.trim()
      ? { customAirlineName: info.customAirlineName.trim() }
      : {}),
    ...(info.flightNumber?.trim()
      ? { flightNumber: info.flightNumber.trim().toUpperCase() }
      : {}),
    ...(info.originAirport?.trim()
      ? { originAirport: info.originAirport.trim() }
      : {}),
    ...(info.destinationAirport?.trim()
      ? { destinationAirport: info.destinationAirport.trim() }
      : {}),
    ...(info.scheduledDepartureDate?.trim()
      ? { scheduledDepartureDate: info.scheduledDepartureDate.trim() }
      : {}),
    ...(actualDepartureDate ? { actualDepartureDate } : {}),
    ...(safeCustomUrl ? { trackingUrl: safeCustomUrl } : {}),
    departureConfirmed,
    consolidationGroupId:
      info.consolidationGroupId?.trim() || createConsolidationGroupId(info.mawbNumber),
    updatedAt: info.updatedAt || new Date().toISOString(),
  };
}

/**
 * Attaches or updates international airline & MAWB details on the shipment's
 * International Departure (index 13) milestone entry.
 *
 * Does NOT alter currentMilestoneIndex automatically. If milestone 13 has not
 * been officially reached yet, the entry is flagged flightInfoOnly: true so it
 * remains hidden from customers until departure is confirmed.
 */
export function upsertInternationalFlightInHistory(
  milestoneHistory: MilestoneHistoryEntry[] = [],
  info: InternationalFlightInfo,
  currentMilestoneIndex: number
): MilestoneHistoryEntry[] {
  const updated = [...milestoneHistory];
  const idx = updated.findIndex(
    (h) => h.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
  );
  const normalizedInfo = normalizeInternationalFlightInfo({
    ...info,
    // Never mark confirmed if the shipment hasn't even reached milestone 13
    departureConfirmed:
      currentMilestoneIndex >= INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
        ? info.departureConfirmed
        : false,
  });

  if (idx !== -1) {
    const existing = updated[idx];
    const shouldStayFlightInfoOnly =
      Boolean(existing.flightInfoOnly) &&
      currentMilestoneIndex < INTERNATIONAL_DEPARTURE_MILESTONE_INDEX;
    updated[idx] = {
      ...existing,
      internationalFlight: normalizedInfo,
      ...(shouldStayFlightInfoOnly ? { flightInfoOnly: true } : {}),
    };
    if (!shouldStayFlightInfoOnly && "flightInfoOnly" in updated[idx]) {
      delete updated[idx].flightInfoOnly;
    }
  } else {
    const isPreDeparture =
      currentMilestoneIndex < INTERNATIONAL_DEPARTURE_MILESTONE_INDEX;
    updated.push({
      milestoneIndex: INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
      milestoneName: MILESTONES[INTERNATIONAL_DEPARTURE_MILESTONE_INDEX].name,
      description: MILESTONES[INTERNATIONAL_DEPARTURE_MILESTONE_INDEX].description,
      timestamp: normalizedInfo.updatedAt!,
      internationalFlight: normalizedInfo,
      ...(isPreDeparture ? { flightInfoOnly: true } : {}),
    });
    updated.sort((a, b) => a.milestoneIndex - b.milestoneIndex);
  }

  return updated;
}

/**
 * Removes international airline & MAWB details from the shipment's milestone
 * history. If the index-13 entry was only a pre-departure placeholder, removes
 * that placeholder entry as well.
 */
export function removeInternationalFlightFromHistory(
  milestoneHistory: MilestoneHistoryEntry[] = []
): MilestoneHistoryEntry[] {
  const updated: MilestoneHistoryEntry[] = [];

  for (const entry of milestoneHistory) {
    if (entry.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX) {
      if (entry.flightInfoOnly) {
        continue;
      }
      const { internationalFlight: _removed, ...rest } = entry;
      updated.push(rest);
    } else {
      updated.push(entry);
    }
  }

  return updated;
}
