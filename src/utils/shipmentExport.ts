import * as XLSX from "xlsx";
import { MILESTONES, Shipment, ShipmentPackageItem } from "../types.js";
import { getReceiverAddress } from "./receiverAddress.ts";
import { getSenderDetails, formatSenderAddressSingleLine } from "./senderDetails.ts";
import {
  calculateChargeableWeightForPackage,
  calculateDimWeightForPackage,
  formatMeasurement,
  getShipmentPackages,
} from "./packageDimensions.ts";
import {
  getDisplayAirlineName,
  getInternationalFlightInfo,
} from "./internationalFlight.ts";
import {
  getDisplayCarrierName,
  getThirdPartyTracking,
} from "./thirdPartyCarrier.ts";

export const SHIPMENT_EXPORT_HEADERS: string[] = [
  "Tracking Number",
  "Reference Number",
  "Booking Date",
  "Origin Country",
  "Destination Country",
  "Port / Gateway",
  "Service Type",
  "Shipment Status",
  "Number of Packages",
  "Sender Name",
  "Sender Phone",
  "Sender Email",
  "Sender Address",
  "Sender City",
  "Sender State",
  "Sender Postal Code",
  "Sender Country",
  "Receiver Name",
  "Receiver Phone",
  "Receiver Email",
  "Receiver Address",
  "Receiver City",
  "Receiver State / Province",
  "Receiver Postal / ZIP Code",
  "Receiver Country",
  "Package Description(s)",
  "Package Dimensions",
  "Dimension Unit",
  "Shipment Weight (KG)",
  "Recorded Actual Weight",
  "Volumetric / DIM Weight",
  "Chargeable Weight",
  "Airline & MAWB",
  "Domestic Carrier & Tracking",
  "Expected Delivery Date",
  "On Hold / Paused",
  "Shipment Notes",
];

export const PACKAGE_DETAIL_EXPORT_HEADERS: string[] = [
  "Tracking Number",
  "Reference Number",
  "Box Label",
  "Package Number",
  "Total Boxes",
  "Description / Contents",
  "Length",
  "Width",
  "Height",
  "Dimension Unit",
  "Actual Weight",
  "Actual Weight Unit",
  "Volumetric / DIM Weight",
  "Volumetric Weight Unit",
  "Chargeable Weight",
  "Chargeable Weight Unit",
  "Chargeable Basis",
];

export interface SelectionState {
  selectedCount: number;
  visibleSelectedCount: number;
  hiddenSelectedCount: number;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
}

export interface ExpandedPackageLabelItem {
  key: string;
  shipment: Shipment;
  boxIndex: number; // 1-based
  totalBoxes: number;
  boxLabel: string; // e.g. "Box 1 of 3"
  pkg: ShipmentPackageItem | null; // null if individual box measurements were not recorded
}

export interface ManifestTotals {
  totalShipments: number;
  totalPackages: number;
  totalShipmentWeightKg: number;
  hasRecordedBoxActualKg: boolean;
  totalBoxActualKg: number;
  hasRecordedBoxActualLbs: boolean;
  totalBoxActualLbs: number;
  hasRecordedChargeableKg: boolean;
  totalChargeableKg: number;
  hasRecordedChargeableLbs: boolean;
  totalChargeableLbs: number;
}

/**
 * Returns the unique stable database identifier for selection tracking.
 * Prefers Supabase `shipments.id` primary key, falling back to `trackingNumber` only when id is absent.
 */
export function getShipmentSelectionKey(shipment: Shipment): string {
  if (shipment.id !== undefined && shipment.id !== null && String(shipment.id).trim() !== "") {
    return `id:${String(shipment.id)}`;
  }
  return `trk:${shipment.trackingNumber}`;
}

/**
 * Returns ONLY the shipment records whose unique selection key is in `selectedKeys`,
 * preserving display order. Supports arbitrary non-consecutive selection.
 */
export function getSelectedShipmentsInOrder(
  shipments: Shipment[],
  selectedKeys: ReadonlySet<string>
): Shipment[] {
  if (selectedKeys.size === 0) return [];
  return shipments.filter((s) => selectedKeys.has(getShipmentSelectionKey(s)));
}

/**
 * Computes selection state metrics against currently displayed (filtered) shipment keys.
 */
export function getSelectionState(
  visibleKeys: string[],
  selectedKeys: ReadonlySet<string>
): SelectionState {
  const selectedCount = selectedKeys.size;
  let visibleSelectedCount = 0;
  for (const key of visibleKeys) {
    if (selectedKeys.has(key)) {
      visibleSelectedCount += 1;
    }
  }
  const hiddenSelectedCount = Math.max(0, selectedCount - visibleSelectedCount);
  const allVisibleSelected =
    visibleKeys.length > 0 && visibleSelectedCount === visibleKeys.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < visibleKeys.length;

  return {
    selectedCount,
    visibleSelectedCount,
    hiddenSelectedCount,
    allVisibleSelected,
    someVisibleSelected,
  };
}

/**
 * Formats the counter label displayed in the admin selection toolbar.
 */
export function formatSelectionCountLabel(count: number): string {
  if (count === 0) return "0 selected";
  return count === 1 ? "1 shipment selected" : `${count} shipments selected`;
}

/**
 * Expands selected shipments into individual box label entries (e.g. Box 1 of 3, Box 2 of 3, Box 3 of 3).
 * Never invents missing box dimensions or weights: when a shipment has no saved per-box record,
 * `pkg` is null so the label clearly displays "Not recorded".
 */
export function expandShipmentBoxes(shipments: Shipment[]): ExpandedPackageLabelItem[] {
  const items: ExpandedPackageLabelItem[] = [];
  for (const shipment of shipments) {
    const savedBoxes = getShipmentPackages(shipment.notifications);
    const declaredCount =
      Number.isFinite(Number(shipment.numberOfPackages)) && Number(shipment.numberOfPackages) > 0
        ? Math.floor(Number(shipment.numberOfPackages))
        : 1;
    const totalBoxes = Math.max(declaredCount, savedBoxes.length, 1);

    for (let i = 0; i < totalBoxes; i += 1) {
      const boxNumber = i + 1;
      const pkg = savedBoxes[i] ?? null;
      items.push({
        key: `${getShipmentSelectionKey(shipment)}-box-${boxNumber}`,
        shipment,
        boxIndex: boxNumber,
        totalBoxes,
        boxLabel: `Box ${boxNumber} of ${totalBoxes}`,
        pkg,
      });
    }
  }
  return items;
}

/**
 * Formats complete receiver address as a single line without inventing missing parts.
 */
export function formatExportDeliveryAddress(shipment: Shipment): string {
  const addr = getReceiverAddress(shipment.notifications);
  if (!addr) return "";
  const parts: string[] = [];
  if (addr.streetAddress?.trim()) parts.push(addr.streetAddress.trim());
  if (addr.apartmentSuite?.trim()) parts.push(addr.apartmentSuite.trim());
  const cityState = [addr.city?.trim(), addr.state?.trim()].filter(Boolean).join(", ");
  const cityStateZip = [cityState, addr.postalCode?.trim()].filter(Boolean).join(" ");
  if (cityStateZip) parts.push(cityStateZip);
  if (addr.country?.trim()) parts.push(addr.country.trim());
  if (addr.additionalInfo?.trim()) parts.push(`Note: ${addr.additionalInfo.trim()}`);
  return parts.join(", ");
}

/**
 * Formats complete sender address as a single line without inventing missing parts.
 */
export function formatExportSenderAddress(shipment: Shipment): string {
  const details = getSenderDetails(shipment.notifications);
  return formatSenderAddressSingleLine(details);
}

/**
 * Formats a compact dimensions summary per box (never invents missing values).
 */
export function formatExportDimensionsList(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  if (pkgs.length === 0) return "";
  return pkgs
    .map((p, idx) => {
      const unit = p.dimensionUnit === "cm" ? "cm" : "in";
      const l = formatMeasurement(p.lengthIn);
      const w = formatMeasurement(p.widthIn);
      const h = formatMeasurement(p.heightIn);
      if (!l && !w && !h) return "";
      const dims = l && w && h ? `${l}×${w}×${h} ${unit}` : [l && `L:${l}`, w && `W:${w}`, h && `H:${h}`].filter(Boolean).join(" ") + ` ${unit}`;
      return pkgs.length > 1 ? `Box ${p.packageNumber || idx + 1}: ${dims}` : dims;
    })
    .filter(Boolean)
    .join("; ");
}

/**
 * Formats unique dimension units used by recorded boxes (e.g. "in", "cm", or "in / cm").
 */
export function formatExportDimensionUnits(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  const units = new Set<string>();
  pkgs.forEach((p) => {
    if (p.lengthIn || p.widthIn || p.heightIn) {
      units.add(p.dimensionUnit === "cm" ? "cm" : "in");
    }
  });
  return Array.from(units).join(" / ");
}

/**
 * Formats recorded package descriptions/contents (omitting blank ones).
 */
export function formatExportDescriptions(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  const items = pkgs
    .map((p, idx) =>
      p.description?.trim()
        ? pkgs.length > 1
          ? `Box ${p.packageNumber || idx + 1}: ${p.description.trim()}`
          : p.description.trim()
        : ""
    )
    .filter(Boolean);
  return items.join("; ");
}

/**
 * Formats recorded actual box weights separated by unit (never blindly sums kg + lbs).
 */
export function formatExportBoxActualWeight(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  let kg = 0;
  let lbs = 0;
  let hasKg = false;
  let hasLbs = false;
  for (const p of pkgs) {
    if (typeof p.actualWeightLbs === "number" && p.actualWeightLbs > 0) {
      if (p.weightUnit === "kg") {
        kg += p.actualWeightLbs;
        hasKg = true;
      } else {
        lbs += p.actualWeightLbs;
        hasLbs = true;
      }
    }
  }
  const parts: string[] = [];
  if (hasKg) parts.push(`${formatMeasurement(parseFloat(kg.toFixed(2)))} kg`);
  if (hasLbs) parts.push(`${formatMeasurement(parseFloat(lbs.toFixed(2)))} lbs`);
  return parts.join(" + ");
}

/**
 * Formats recorded volumetric / dimensional weights separated by unit.
 */
export function formatExportDimWeight(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  let kg = 0;
  let lbs = 0;
  let hasKg = false;
  let hasLbs = false;
  for (const p of pkgs) {
    const dim = calculateDimWeightForPackage(p);
    if (dim) {
      if (dim.unit === "kg") {
        kg += dim.value;
        hasKg = true;
      } else {
        lbs += dim.value;
        hasLbs = true;
      }
    }
  }
  const parts: string[] = [];
  if (hasKg) parts.push(`${formatMeasurement(parseFloat(kg.toFixed(2)))} kg`);
  if (hasLbs) parts.push(`${formatMeasurement(parseFloat(lbs.toFixed(2)))} lbs`);
  return parts.join(" + ");
}

/**
 * Formats recorded chargeable weights separated by unit (only when BOTH actual & DIM exist).
 */
export function formatExportChargeableWeight(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  let kg = 0;
  let lbs = 0;
  let hasKg = false;
  let hasLbs = false;
  for (const p of pkgs) {
    const chg = calculateChargeableWeightForPackage(p);
    if (chg) {
      if (chg.unit === "kg") {
        kg += chg.value;
        hasKg = true;
      } else {
        lbs += chg.value;
        hasLbs = true;
      }
    }
  }
  const parts: string[] = [];
  if (hasKg) parts.push(`${formatMeasurement(parseFloat(kg.toFixed(2)))} kg`);
  if (hasLbs) parts.push(`${formatMeasurement(parseFloat(lbs.toFixed(2)))} lbs`);
  return parts.join(" + ");
}

/**
 * Computes manifest totals accurately across selected shipments without inventing missing weights
 * or mixing kg and lbs.
 */
export function calculateManifestTotals(shipments: Shipment[]): ManifestTotals {
  let totalPackages = 0;
  let totalShipmentWeightKg = 0;
  let totalBoxActualKg = 0;
  let totalBoxActualLbs = 0;
  let hasRecordedBoxActualKg = false;
  let hasRecordedBoxActualLbs = false;
  let totalChargeableKg = 0;
  let totalChargeableLbs = 0;
  let hasRecordedChargeableKg = false;
  let hasRecordedChargeableLbs = false;

  for (const s of shipments) {
    const savedBoxes = getShipmentPackages(s.notifications);
    const declared = Number.isFinite(Number(s.numberOfPackages)) ? Number(s.numberOfPackages) : 0;
    totalPackages += Math.max(declared, savedBoxes.length);
    if (Number.isFinite(Number(s.weight)) && Number(s.weight) > 0) {
      totalShipmentWeightKg += Number(s.weight);
    }

    for (const p of savedBoxes) {
      if (typeof p.actualWeightLbs === "number" && p.actualWeightLbs > 0) {
        if (p.weightUnit === "kg") {
          totalBoxActualKg += p.actualWeightLbs;
          hasRecordedBoxActualKg = true;
        } else {
          totalBoxActualLbs += p.actualWeightLbs;
          hasRecordedBoxActualLbs = true;
        }
      }
      const chg = calculateChargeableWeightForPackage(p);
      if (chg) {
        if (chg.unit === "kg") {
          totalChargeableKg += chg.value;
          hasRecordedChargeableKg = true;
        } else {
          totalChargeableLbs += chg.value;
          hasRecordedChargeableLbs = true;
        }
      }
    }
  }

  return {
    totalShipments: shipments.length,
    totalPackages,
    totalShipmentWeightKg: parseFloat(totalShipmentWeightKg.toFixed(2)),
    hasRecordedBoxActualKg,
    totalBoxActualKg: parseFloat(totalBoxActualKg.toFixed(2)),
    hasRecordedBoxActualLbs,
    totalBoxActualLbs: parseFloat(totalBoxActualLbs.toFixed(2)),
    hasRecordedChargeableKg,
    totalChargeableKg: parseFloat(totalChargeableKg.toFixed(2)),
    hasRecordedChargeableLbs,
    totalChargeableLbs: parseFloat(totalChargeableLbs.toFixed(2)),
  };
}

/**
 * Formats international airline & MAWB information if saved on the shipment.
 */
export function formatExportAirlineInfo(shipment: Shipment): string {
  const flight = getInternationalFlightInfo(shipment.milestoneHistory);
  if (!flight) return "";
  const airline = getDisplayAirlineName(flight);
  const parts = [airline, flight.mawbNumber ? `MAWB: ${flight.mawbNumber}` : ""].filter(
    Boolean
  );
  if (flight.flightNumber) parts.push(`Flight: ${flight.flightNumber}`);
  return parts.join(" | ");
}

/**
 * Formats third-party domestic carrier handover details if saved on the shipment.
 */
export function formatExportCarrierInfo(shipment: Shipment): string {
  const tp = getThirdPartyTracking(shipment.milestoneHistory);
  if (!tp) return "";
  const carrier = getDisplayCarrierName(tp);
  return `${carrier}: ${tp.trackingNumber}`;
}

/**
 * Resolves the human-readable status label for a shipment.
 */
export function getExportMilestoneLabel(shipment: Shipment): string {
  if (shipment.isPaused) return "On Hold / Postponed";
  const milestone = MILESTONES[shipment.currentMilestoneIndex];
  return milestone ? milestone.name : `Stage ${shipment.currentMilestoneIndex}`;
}

/**
 * Neutralizes spreadsheet formula injection (leading =, +, -, @, tab, CR)
 * and applies RFC 4180 CSV quoting.
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Converts a single shipment record into an ordered array matching SHIPMENT_EXPORT_HEADERS.
 */
export function shipmentToExportRow(shipment: Shipment): (string | number)[] {
  const sender = getSenderDetails(shipment.notifications);
  const receiverAddr = getReceiverAddress(shipment.notifications);
  const receiverStreet = receiverAddr
    ? [receiverAddr.streetAddress, receiverAddr.apartmentSuite, receiverAddr.additionalInfo]
        .filter(Boolean)
        .join(", ")
    : "";
  const senderStreet = sender
    ? [sender.streetAddress, sender.apartmentSuite].filter(Boolean).join(", ")
    : "";

  return [
    shipment.trackingNumber || "",
    shipment.referenceNumber || "",
    shipment.bookingDate || "",
    shipment.originCountry || "",
    shipment.destinationCountry || "",
    shipment.portGateway || "",
    shipment.serviceType || "",
    getExportMilestoneLabel(shipment),
    Number.isFinite(Number(shipment.numberOfPackages))
      ? Number(shipment.numberOfPackages)
      : 0,
    shipment.senderName || "",
    sender?.phoneNumber || "",
    sender?.email || "",
    senderStreet,
    sender?.city || "",
    sender?.state || "",
    sender?.postalCode || "",
    sender?.country || shipment.originCountry || "",
    shipment.receiverName || "",
    shipment.phoneNumber || "",
    receiverAddr?.email || "",
    receiverStreet,
    receiverAddr?.city || "",
    receiverAddr?.state || "",
    receiverAddr?.postalCode || "",
    receiverAddr?.country || shipment.destinationCountry || "",
    formatExportDescriptions(shipment),
    formatExportDimensionsList(shipment),
    formatExportDimensionUnits(shipment),
    Number.isFinite(Number(shipment.weight)) ? Number(shipment.weight) : 0,
    formatExportBoxActualWeight(shipment),
    formatExportDimWeight(shipment),
    formatExportChargeableWeight(shipment),
    formatExportAirlineInfo(shipment),
    formatExportCarrierInfo(shipment),
    shipment.expectedDeliveryDate || "",
    shipment.isPaused ? "YES" : "NO",
    shipment.shipmentNotes || "",
  ];
}

/**
 * Builds the UTF-8 CSV document string containing strictly the provided shipments.
 */
export function buildShipmentsCsv(shipments: Shipment[]): string {
  const lines: string[] = [
    SHIPMENT_EXPORT_HEADERS.map(sanitizeCsvCell).join(","),
  ];
  for (const shipment of shipments) {
    lines.push(shipmentToExportRow(shipment).map(sanitizeCsvCell).join(","));
  }
  return lines.join("\r\n");
}

/**
 * Builds a clean, collision-free filename for selective export downloads.
 */
export function buildExportFilename(
  count: number,
  extension: "csv" | "xlsx"
): string {
  const dateStr = new Date().toISOString().split("T")[0];
  const label = count === 1 ? "1-record" : `${count}-records`;
  return `SHIPPLIX_SELECTED_SHIPMENTS_${dateStr}_${label}.${extension}`;
}

/**
 * Triggers a browser download of ONLY the selected shipment records as a CSV file.
 */
export function exportSelectedShipmentsToCsv(shipments: Shipment[]): string {
  if (shipments.length === 0) {
    throw new Error("No shipments selected for CSV export.");
  }
  const csvContent = `\uFEFF${buildShipmentsCsv(shipments)}`;
  const filename = buildExportFilename(shipments.length, "csv");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

function buildTypedWorksheet(
  headers: string[],
  dataRows: (string | number)[][]
): XLSX.WorkSheet {
  const rows: (string | number)[][] = [headers, ...dataRows];
  const ws: XLSX.WorkSheet = {};
  const colWidths = headers.map((h) => Math.max(12, h.length + 3));

  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      if (typeof val === "number" && rIdx > 0 && Number.isFinite(val)) {
        ws[addr] = { t: "n", v: val };
        colWidths[cIdx] = Math.max(colWidths[cIdx], String(val).length + 4);
      } else {
        const text = val === null || val === undefined ? "" : String(val);
        // Explicit string type prevents formula execution and preserves leading zeros / phone numbers
        ws[addr] = { t: "s", v: text };
        colWidths[cIdx] = Math.min(48, Math.max(colWidths[cIdx], text.length + 3));
      }
    });
  });

  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: rows.length - 1, c: headers.length - 1 },
  });
  ws["!cols"] = colWidths.map((wch) => ({ wch }));
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: rows.length - 1, c: headers.length - 1 },
    }),
  };
  return ws;
}

/**
 * Builds a two-sheet XLSX workbook:
 *  - Sheet 1 ("Selected Shipments"): complete shipment/sender/receiver/weight summary
 *  - Sheet 2 ("Package Details"): individual box rows (Box 1 of N, etc.) without fabricating missing values
 */
export function buildShipmentsWorkbook(shipments: Shipment[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const summarySheet = buildTypedWorksheet(
    SHIPMENT_EXPORT_HEADERS,
    shipments.map(shipmentToExportRow)
  );
  XLSX.utils.book_append_sheet(wb, summarySheet, "Selected Shipments");

  const boxItems = expandShipmentBoxes(shipments);
  const packageRows: (string | number)[][] = boxItems.map((item) => {
    const p = item.pkg;
    const dimUnit = p ? (p.dimensionUnit === "cm" ? "cm" : "in") : "";
    const wtUnit = p ? (p.weightUnit === "kg" ? "kg" : "lbs") : "";
    const dimRes = p ? calculateDimWeightForPackage(p) : null;
    const chgRes = p ? calculateChargeableWeightForPackage(p) : null;

    return [
      item.shipment.trackingNumber || "",
      item.shipment.referenceNumber || "",
      item.boxLabel,
      item.boxIndex,
      item.totalBoxes,
      p?.description || "",
      p?.lengthIn !== undefined ? p.lengthIn : "",
      p?.widthIn !== undefined ? p.widthIn : "",
      p?.heightIn !== undefined ? p.heightIn : "",
      p && (p.lengthIn || p.widthIn || p.heightIn) ? dimUnit : "",
      p?.actualWeightLbs !== undefined ? p.actualWeightLbs : "",
      p?.actualWeightLbs !== undefined ? wtUnit : "",
      dimRes ? dimRes.value : "",
      dimRes ? dimRes.unit : "",
      chgRes ? chgRes.value : "",
      chgRes ? chgRes.unit : "",
      chgRes ? chgRes.basis : "",
    ];
  });

  const packageSheet = buildTypedWorksheet(
    PACKAGE_DETAIL_EXPORT_HEADERS,
    packageRows
  );
  XLSX.utils.book_append_sheet(wb, packageSheet, "Package Details");

  return wb;
}

/**
 * Triggers a browser download of ONLY the selected shipment records as an Excel (.xlsx) file.
 */
export function exportSelectedShipmentsToXlsx(shipments: Shipment[]): string {
  if (shipments.length === 0) {
    throw new Error("No shipments selected for Excel export.");
  }
  const wb = buildShipmentsWorkbook(shipments);
  const filename = buildExportFilename(shipments.length, "xlsx");
  XLSX.writeFile(wb, filename);
  return filename;
}
