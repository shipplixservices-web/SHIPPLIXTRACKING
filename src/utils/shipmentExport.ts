import * as XLSX from "xlsx";
import { MILESTONES, Shipment } from "../types.js";
import { getReceiverAddress } from "./receiverAddress.ts";
import {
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
  "Sender Name",
  "Receiver Name",
  "Phone Number",
  "Origin Country",
  "Destination Country",
  "Port / Gateway",
  "Delivery Address",
  "Weight (KG)",
  "Number of Packages",
  "Package / Carton Details",
  "Service Type",
  "Current Status",
  "Booking Date",
  "Expected Delivery Date",
  "Airline & MAWB",
  "Domestic Carrier & Tracking",
  "On Hold / Paused",
  "Shipment Notes",
];

export interface SelectionState {
  selectedCount: number;
  visibleSelectedCount: number;
  hiddenSelectedCount: number;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
}

/**
 * Returns only the shipment records whose trackingNumber is present in selectedIds,
 * preserving the order of `shipments`. Supports arbitrary non-consecutive selection.
 */
export function getSelectedShipmentsInOrder(
  shipments: Shipment[],
  selectedIds: ReadonlySet<string>
): Shipment[] {
  if (selectedIds.size === 0) return [];
  return shipments.filter((s) => selectedIds.has(s.trackingNumber));
}

/**
 * Computes selection state metrics against the currently displayed (filtered) shipment IDs.
 */
export function getSelectionState(
  visibleIds: string[],
  selectedIds: ReadonlySet<string>
): SelectionState {
  const selectedCount = selectedIds.size;
  let visibleSelectedCount = 0;
  for (const id of visibleIds) {
    if (selectedIds.has(id)) {
      visibleSelectedCount += 1;
    }
  }
  const hiddenSelectedCount = Math.max(0, selectedCount - visibleSelectedCount);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleSelectedCount === visibleIds.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < visibleIds.length;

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
 * Formats the saved internal receiver address (if any) into a single clean export line.
 */
export function formatExportDeliveryAddress(shipment: Shipment): string {
  const addr = getReceiverAddress(shipment.notifications);
  if (!addr) return "";
  const parts: string[] = [];
  if (addr.streetAddress?.trim()) parts.push(addr.streetAddress.trim());
  if (addr.apartmentSuite?.trim()) parts.push(addr.apartmentSuite.trim());
  const cityState = [addr.city?.trim(), addr.state?.trim()]
    .filter(Boolean)
    .join(", ");
  const cityStateZip = [cityState, addr.postalCode?.trim()]
    .filter(Boolean)
    .join(" ");
  if (cityStateZip) parts.push(cityStateZip);
  if (addr.country?.trim()) parts.push(addr.country.trim());
  if (addr.additionalInfo?.trim()) parts.push(`Note: ${addr.additionalInfo.trim()}`);
  return parts.join(", ");
}

/**
 * Formats saved carton dimensions & gross weights (if any) for export/print columns.
 */
export function formatExportPackageDetails(shipment: Shipment): string {
  const pkgs = getShipmentPackages(shipment.notifications);
  if (pkgs.length === 0) return "";
  return pkgs
    .map((p, idx) => {
      const dims = [p.lengthIn, p.widthIn, p.heightIn]
        .filter((v) => typeof v === "number" && v > 0)
        .map((v) => formatMeasurement(v!))
        .join("x");
      const wt =
        typeof p.actualWeightLbs === "number" && p.actualWeightLbs > 0
          ? `${formatMeasurement(p.actualWeightLbs)} lbs`
          : "";
      const details = [dims ? `${dims} in` : "", wt].filter(Boolean).join(" / ");
      return `Pkg ${p.packageNumber || idx + 1}: ${details}`;
    })
    .join("; ");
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
  return [
    shipment.trackingNumber || "",
    shipment.referenceNumber || "",
    shipment.senderName || "",
    shipment.receiverName || "",
    shipment.phoneNumber || "",
    shipment.originCountry || "",
    shipment.destinationCountry || "",
    shipment.portGateway || "",
    formatExportDeliveryAddress(shipment),
    Number.isFinite(Number(shipment.weight)) ? Number(shipment.weight) : 0,
    Number.isFinite(Number(shipment.numberOfPackages))
      ? Number(shipment.numberOfPackages)
      : 0,
    formatExportPackageDetails(shipment),
    shipment.serviceType || "",
    getExportMilestoneLabel(shipment),
    shipment.bookingDate || "",
    shipment.expectedDeliveryDate || "",
    formatExportAirlineInfo(shipment),
    formatExportCarrierInfo(shipment),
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
 * Does not modify any shipment records or database state.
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

/**
 * Builds an XLSX workbook object with explicit string cell typing so Excel
 * preserves leading zeros, phone numbers, and never interprets text as formulas.
 */
export function buildShipmentsWorkbook(shipments: Shipment[]): XLSX.WorkBook {
  const rows: (string | number)[][] = [
    SHIPMENT_EXPORT_HEADERS,
    ...shipments.map(shipmentToExportRow),
  ];

  const ws: XLSX.WorkSheet = {};
  const colWidths = SHIPMENT_EXPORT_HEADERS.map((h) => Math.max(12, h.length + 3));

  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      if (typeof val === "number" && rIdx > 0) {
        ws[addr] = { t: "n", v: val };
        colWidths[cIdx] = Math.max(colWidths[cIdx], String(val).length + 4);
      } else {
        const text = val === null || val === undefined ? "" : String(val);
        // Explicit string cell (`t: "s"`) guarantees Excel renders text literally
        // without evaluating formulas (e.g. phone numbers starting with "+").
        ws[addr] = { t: "s", v: text };
        colWidths[cIdx] = Math.min(48, Math.max(colWidths[cIdx], text.length + 3));
      }
    });
  });

  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: rows.length - 1, c: SHIPMENT_EXPORT_HEADERS.length - 1 },
  });
  ws["!cols"] = colWidths.map((wch) => ({ wch }));
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: rows.length - 1, c: SHIPMENT_EXPORT_HEADERS.length - 1 },
    }),
  };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Selected Shipments");
  return wb;
}

/**
 * Triggers a browser download of ONLY the selected shipment records as an Excel (.xlsx) file.
 * Does not modify any shipment records or database state.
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
