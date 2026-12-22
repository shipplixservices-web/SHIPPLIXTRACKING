import {
  LOCAL_DISTRIBUTION_MILESTONE_INDEX,
  MILESTONES,
  MilestoneHistoryEntry,
  ThirdPartyCarrierName,
  ThirdPartyTrackingInfo,
} from "../types.js";

export const CARRIER_OPTIONS: ThirdPartyCarrierName[] = [
  "FedEx",
  "UPS",
  "USPS",
  "DHL",
  "Other",
];

/**
 * Returns only real milestone history entries (excluding pre-milestone placeholder
 * records saved before Local Distribution Processing or International Departure
 * were officially reached).
 */
export function getRealMilestoneHistory(
  milestoneHistory: MilestoneHistoryEntry[] = []
): MilestoneHistoryEntry[] {
  return milestoneHistory.filter(
    (entry) => !entry.handoverOnly && !entry.flightInfoOnly
  );
}

/**
 * Safely returns the saved third-party carrier handover record from a shipment's
 * Local Distribution Processing milestone entry, or null if none is saved.
 */
export function getThirdPartyTracking(
  milestoneHistory: MilestoneHistoryEntry[] = []
): ThirdPartyTrackingInfo | null {
  const entry = milestoneHistory.find(
    (h) => h.milestoneIndex === LOCAL_DISTRIBUTION_MILESTONE_INDEX
  );
  const info = entry?.thirdPartyTracking;
  if (!info || !info.carrierName || !info.trackingNumber?.trim()) {
    return null;
  }
  return info;
}

/**
 * Returns the human-readable carrier name for display.
 */
export function getDisplayCarrierName(info: ThirdPartyTrackingInfo): string {
  if (info.carrierName === "Other" && info.customCarrierName?.trim()) {
    return info.customCarrierName.trim();
  }
  return info.carrierName;
}

/**
 * Validates that a custom URL uses https: so external links are always safe.
 */
export function sanitizeHttpsUrl(rawUrl?: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds the official carrier tracking URL with the customer's tracking number.
 */
export function getCarrierTrackingUrl(
  info: ThirdPartyTrackingInfo
): string | null {
  const trimmed = info.trackingNumber?.trim();
  if (!trimmed) return null;
  const encoded = encodeURIComponent(trimmed);

  switch (info.carrierName) {
    case "FedEx":
      return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
    case "UPS":
      return `https://www.ups.com/track?tracknum=${encoded}`;
    case "USPS":
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encoded}`;
    case "DHL":
      return `https://www.dhl.com/global-en/home/tracking.html?tracking-id=${encoded}`;
    case "Other":
      return sanitizeHttpsUrl(info.trackingUrl);
    default:
      return null;
  }
}

/**
 * Formats a YYYY-MM-DD handover date cleanly without UTC timezone shifting.
 */
export function formatHandoverDate(dateStr?: string): string {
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
 * Attaches or updates third-party carrier handover data on the existing
 * shipment's Local Distribution Processing (index 20) milestone entry.
 */
export function upsertThirdPartyTrackingInHistory(
  milestoneHistory: MilestoneHistoryEntry[] = [],
  info: ThirdPartyTrackingInfo
): MilestoneHistoryEntry[] {
  const updated = [...milestoneHistory];
  const idx = updated.findIndex(
    (h) => h.milestoneIndex === LOCAL_DISTRIBUTION_MILESTONE_INDEX
  );

  const normalizedInfo: ThirdPartyTrackingInfo = {
    carrierName: info.carrierName,
    trackingNumber: info.trackingNumber.trim(),
    handoverDate: info.handoverDate.trim(),
    updatedAt: new Date().toISOString(),
    ...(info.carrierName === "Other" && info.customCarrierName?.trim()
      ? { customCarrierName: info.customCarrierName.trim() }
      : {}),
    ...(info.handoverNote?.trim()
      ? { handoverNote: info.handoverNote.trim() }
      : {}),
    ...(info.carrierName === "Other" && sanitizeHttpsUrl(info.trackingUrl)
      ? { trackingUrl: sanitizeHttpsUrl(info.trackingUrl)! }
      : {}),
  };

  if (idx !== -1) {
    updated[idx] = {
      ...updated[idx],
      thirdPartyTracking: normalizedInfo,
    };
  } else {
    updated.push({
      milestoneIndex: LOCAL_DISTRIBUTION_MILESTONE_INDEX,
      milestoneName: MILESTONES[LOCAL_DISTRIBUTION_MILESTONE_INDEX].name,
      description: MILESTONES[LOCAL_DISTRIBUTION_MILESTONE_INDEX].description,
      timestamp: normalizedInfo.updatedAt!,
      thirdPartyTracking: normalizedInfo,
      handoverOnly: true,
    });
    updated.sort((a, b) => a.milestoneIndex - b.milestoneIndex);
  }

  return updated;
}

/**
 * Removes third-party carrier handover data from the shipment's milestone history.
 * If the index-20 entry was only created to hold handover info before milestone 20
 * was officially reached, removes that placeholder entry as well.
 */
export function removeThirdPartyTrackingFromHistory(
  milestoneHistory: MilestoneHistoryEntry[] = []
): MilestoneHistoryEntry[] {
  const updated: MilestoneHistoryEntry[] = [];

  for (const entry of milestoneHistory) {
    if (entry.milestoneIndex === LOCAL_DISTRIBUTION_MILESTONE_INDEX) {
      if (entry.handoverOnly) {
        continue;
      }
      const { thirdPartyTracking: _removed, ...rest } = entry;
      updated.push(rest);
    } else {
      updated.push(entry);
    }
  }

  return updated;
}
