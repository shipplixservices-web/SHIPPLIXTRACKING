import React, { useEffect, useMemo, useState } from "react";
import {
  Printer,
  X,
  Eraser,
  Tag,
  FileText,
  ClipboardList,
} from "lucide-react";
import { Shipment } from "../types.js";
import ShipplixLogo from "./ShipplixLogo.tsx";
import { TrackingBarcode, TrackingQRCode } from "./TrackingBarcode.tsx";
import {
  calculateManifestTotals,
  expandShipmentBoxes,
  formatExportAirlineInfo,
  formatExportBoxActualWeight,
  formatExportCarrierInfo,
  formatExportChargeableWeight,
  formatExportDeliveryAddress,
  formatExportDimWeight,
  formatExportDimensionsList,
  formatExportSenderAddress,
  getExportMilestoneLabel,
} from "../utils/shipmentExport.ts";
import { getReceiverAddress } from "../utils/receiverAddress.ts";
import { getSenderDetails } from "../utils/senderDetails.ts";
import {
  calculateChargeableWeightForPackage,
  calculateDimWeightForPackage,
  formatMeasurement,
  getShipmentPackages,
} from "../utils/packageDimensions.ts";

export type PrintSuiteMode = "labels" | "documents" | "manifest";
export type LabelPaperSize = "4x6" | "a4";

interface ShipmentPrintSuiteProps {
  mode: PrintSuiteMode;
  shipments: Shipment[];
  adminEmail?: string;
  onModeChange: (mode: PrintSuiteMode) => void;
  onClose: () => void;
  onClearSelection: () => void;
}

export default function ShipmentPrintSuite({
  mode,
  shipments,
  adminEmail,
  onModeChange,
  onClose,
  onClearSelection,
}: ShipmentPrintSuiteProps) {
  const [labelSize, setLabelSize] = useState<LabelPaperSize>("4x6");

  useEffect(() => {
    document.body.classList.add("printing-manifest");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.classList.remove("printing-manifest");
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const expandedBoxes = useMemo(() => expandShipmentBoxes(shipments), [shipments]);
  const manifestTotals = useMemo(() => calculateManifestTotals(shipments), [shipments]);
  const generatedAt = useMemo(() => new Date().toLocaleString(), []);

  // Configure exact @page print size dynamically for current print mode
  const dynamicPageCss =
    mode === "labels" && labelSize === "4x6"
      ? "@media print { @page { size: 4in 6in; margin: 0; } }"
      : mode === "manifest"
      ? "@media print { @page { size: A4 landscape; margin: 8mm; } }"
      : "@media print { @page { size: A4 portrait; margin: 10mm; } }";

  const modeTitle =
    mode === "labels"
      ? `Shipment Labels (${expandedBoxes.length} ${expandedBoxes.length === 1 ? "box" : "boxes"} across ${shipments.length} ${shipments.length === 1 ? "shipment" : "shipments"})`
      : mode === "documents"
      ? `Full Shipment Documents (${shipments.length} ${shipments.length === 1 ? "shipment" : "shipments"})`
      : `Shipment Manifest (${shipments.length} ${shipments.length === 1 ? "shipment" : "shipments"})`;

  const formatBoxDims = (pkg: ReturnType<typeof getShipmentPackages>[number] | null) => {
    if (!pkg) return "Not recorded";
    const unit = pkg.dimensionUnit === "cm" ? "cm" : "in";
    const l = formatMeasurement(pkg.lengthIn);
    const w = formatMeasurement(pkg.widthIn);
    const h = formatMeasurement(pkg.heightIn);
    if (l && w && h) return `${l} × ${w} × ${h} ${unit}`;
    const partial = [l && `L:${l}`, w && `W:${w}`, h && `H:${h}`].filter(Boolean);
    return partial.length > 0 ? `${partial.join(" ")} ${unit}` : "Not recorded";
  };

  const formatBoxActualWeight = (
    pkg: ReturnType<typeof getShipmentPackages>[number] | null,
    shipment: Shipment,
    totalBoxes: number
  ) => {
    if (pkg && typeof pkg.actualWeightLbs === "number" && pkg.actualWeightLbs > 0) {
      return `${formatMeasurement(pkg.actualWeightLbs)} ${pkg.weightUnit === "kg" ? "kg" : "lbs"}`;
    }
    // Only show overall shipment weight when it's a single-box shipment and clearly labeled
    if (totalBoxes === 1 && Number.isFinite(Number(shipment.weight)) && Number(shipment.weight) > 0) {
      return `${shipment.weight} kg (total)`;
    }
    return "Not recorded";
  };

  const formatDimWeight = (pkg: ReturnType<typeof getShipmentPackages>[number] | null) => {
    if (!pkg) return "Not recorded";
    const res = calculateDimWeightForPackage(pkg);
    return res ? `${formatMeasurement(res.value)} ${res.unit}` : "Not recorded";
  };

  const formatChargeableWeight = (pkg: ReturnType<typeof getShipmentPackages>[number] | null) => {
    if (!pkg) return "Not recorded";
    const res = calculateChargeableWeightForPackage(pkg);
    return res ? `${formatMeasurement(res.value)} ${res.unit}` : "Not recorded";
  };

  return (
    <div
      id="shipplix-print-overlay"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex flex-col overflow-hidden print:static print:inset-auto print:bg-white print:backdrop-blur-none print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label={modeTitle}
    >
      <style>{dynamicPageCss}</style>

      {/* Non-printing Control Toolbar */}
      <div className="print:hidden bg-[#032B73] text-white border-b-4 border-[#FFD700] px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2">
            <Printer className="h-5 w-5 text-[#FFD700] shrink-0" />
            <div>
              <h2 className="text-sm font-black tracking-tight leading-tight">
                {modeTitle}
              </h2>
              <p className="text-[10px] text-blue-200 font-mono">
                Shipplix Print Suite • Strictly selected records only
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="inline-flex bg-white/10 rounded-lg p-0.5 border border-white/15">
            <button
              type="button"
              onClick={() => onModeChange("labels")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors ${
                mode === "labels" ? "bg-[#FFD700] text-[#032B73]" : "text-blue-100 hover:text-white"
              }`}
            >
              <Tag className="h-3 w-3" />
              <span>Labels</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange("documents")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors ${
                mode === "documents" ? "bg-[#FFD700] text-[#032B73]" : "text-blue-100 hover:text-white"
              }`}
            >
              <FileText className="h-3 w-3" />
              <span>Documents</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange("manifest")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors ${
                mode === "manifest" ? "bg-[#FFD700] text-[#032B73]" : "text-blue-100 hover:text-white"
              }`}
            >
              <ClipboardList className="h-3 w-3" />
              <span>Manifest</span>
            </button>
          </div>

          {/* Label Paper Size Selector (only for Labels mode) */}
          {mode === "labels" && (
            <div className="inline-flex items-center bg-white/10 rounded-lg p-0.5 border border-white/15 text-[11px] font-mono">
              <button
                id="btn-label-size-4x6"
                type="button"
                onClick={() => setLabelSize("4x6")}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  labelSize === "4x6" ? "bg-white text-[#032B73]" : "text-blue-100 hover:text-white"
                }`}
              >
                4 × 6 in
              </button>
              <button
                id="btn-label-size-a4"
                type="button"
                onClick={() => setLabelSize("a4")}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  labelSize === "a4" ? "bg-white text-[#032B73]" : "text-blue-100 hover:text-white"
                }`}
              >
                A4 Sheet
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            id="btn-print-manifest-now"
            type="button"
            onClick={() => window.print()}
            className="bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black tracking-wide flex items-center space-x-1.5 shadow-sm transition-colors"
          >
            <Printer className="h-4 w-4" />
            <span>Print Now</span>
          </button>

          <button
            id="btn-print-clear-selection"
            type="button"
            onClick={() => {
              onClearSelection();
              onClose();
            }}
            className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-3 py-2 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-colors"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear Selection</span>
          </button>

          <button
            id="btn-print-close"
            type="button"
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-lg transition-colors"
            aria-label="Close print preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Preview Area */}
      <div className="flex-1 overflow-y-auto bg-slate-200 p-4 sm:p-8 print:p-0 print:bg-white print:overflow-visible">
        <div
          id="shipplix-print-sheet"
          className="mx-auto print:max-w-none print:w-full print:m-0 print:p-0"
        >
          {/* ================= OPTION 1: FULL SHIPMENT LABELS ================= */}
          {mode === "labels" && (
            <div
              className={
                labelSize === "4x6"
                  ? "flex flex-col items-center gap-6 print:block print:gap-0"
                  : "flex flex-col items-center gap-6 print:grid print:grid-cols-1 print:gap-6"
              }
            >
              {expandedBoxes.map((item, idx) => {
                const { shipment: s, pkg, boxLabel, totalBoxes } = item;
                const sender = getSenderDetails(s.notifications);
                const receiverAddr = getReceiverAddress(s.notifications);
                const senderAddrLine = formatExportSenderAddress(s);
                const isLast = idx === expandedBoxes.length - 1;
                const airlineInfo = formatExportAirlineInfo(s);

                return (
                  <section
                    key={item.key}
                    data-testid="shipment-label-card"
                    className={`bg-white text-black border-2 border-black flex flex-col justify-between overflow-hidden break-inside-avoid ${
                      labelSize === "4x6"
                        ? "w-[384px] min-h-[576px] p-3 print:w-[4in] print:h-[6in] print:min-h-[6in] print:max-h-[6in] print:border print:p-[0.14in] shadow-xl print:shadow-none"
                        : "w-full max-w-[720px] p-6 border-2 border-black rounded-sm shadow-lg print:shadow-none print:max-w-none"
                    } ${!isLast ? "print:break-after-page" : ""}`}
                    style={!isLast ? { pageBreakAfter: "always" } : undefined}
                  >
                    {/* Header: Branding + Service + Box Count */}
                    <div>
                      <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-2">
                        <div className="flex items-center space-x-2">
                          <ShipplixLogo
                            variant="horizontal"
                            textColor="text-[#032B73]"
                            size="xs"
                          />
                        </div>
                        <div className="text-right leading-none">
                          <span className="inline-block bg-black text-white font-mono font-black text-[10px] px-2 py-0.5 uppercase tracking-wider">
                            {s.serviceType}
                          </span>
                          <span className="block font-mono font-black text-xs mt-1 text-black">
                            {boxLabel.toUpperCase()}
                          </span>
                        </div>
                      </div>

                      {/* Route & Gateway Strip */}
                      <div className="flex items-center justify-between bg-slate-100 border border-black px-2 py-1 text-[10px] font-mono font-bold uppercase mb-2 print:bg-slate-100">
                        <span>
                          FROM: {s.originCountry || "Nigeria"}
                        </span>
                        <span className="text-sm font-black leading-none">→</span>
                        <span>
                          TO: {s.destinationCountry}
                          {s.portGateway ? ` (${s.portGateway})` : ""}
                        </span>
                      </div>

                      {/* Large Tracking Number + QR */}
                      <div className="flex items-center justify-between gap-2 border-b-2 border-black pb-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <span className="block text-[8px] font-mono uppercase text-gray-600 font-bold tracking-wider">
                            SHIPPLIX TRACKING / AWB
                          </span>
                          <div className="font-mono font-black text-lg sm:text-xl tracking-tight text-black break-all leading-tight">
                            {s.trackingNumber}
                          </div>
                          <div className="flex flex-wrap gap-x-3 text-[9px] font-mono text-gray-700 mt-0.5">
                            <span>REF: <strong>{s.referenceNumber || "—"}</strong></span>
                            <span>BOOKED: <strong>{s.bookingDate || "—"}</strong></span>
                          </div>
                        </div>
                        <TrackingQRCode value={s.trackingNumber} size={labelSize === "4x6" ? 56 : 76} />
                      </div>

                      {/* Sender Section */}
                      <div className="border-b border-gray-400 pb-2 mb-2 text-[10px] leading-snug">
                        <span className="block text-[8px] font-mono font-black uppercase tracking-wider text-gray-600">
                          FROM (SENDER)
                        </span>
                        <p className="font-bold text-black">{s.senderName || "Not recorded"}</p>
                        {(sender?.phoneNumber || sender?.email) && (
                          <p className="font-mono text-[9px] text-gray-800 break-all">
                            {[sender.phoneNumber && `Tel: ${sender.phoneNumber}`, sender.email]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                        )}
                        <p className="text-[9px] text-gray-800 break-words">
                          {senderAddrLine || s.originCountry || "Address not recorded"}
                        </p>
                      </div>

                      {/* Receiver Section (prominent for delivery sorting) */}
                      <div className="border-b-2 border-black pb-2 mb-2 leading-snug">
                        <span className="block text-[8px] font-mono font-black uppercase tracking-wider text-gray-600">
                          TO (RECEIVER / DELIVER TO)
                        </span>
                        <p className="text-sm font-black text-black break-words">
                          {s.receiverName || "Not recorded"}
                        </p>
                        {s.phoneNumber && (
                          <p className="font-mono text-[10px] font-bold text-black">
                            TEL: {s.phoneNumber}
                          </p>
                        )}
                        {receiverAddr?.email && (
                          <p className="text-[9px] text-gray-800 break-all">
                            Email: {receiverAddr.email}
                          </p>
                        )}
                        {receiverAddr ? (
                          <div className="text-[11px] font-semibold text-black mt-0.5 break-words">
                            <p>{receiverAddr.streetAddress}</p>
                            {receiverAddr.apartmentSuite && <p>{receiverAddr.apartmentSuite}</p>}
                            <p className="font-black text-xs">
                              {[receiverAddr.city, receiverAddr.state].filter(Boolean).join(", ")}{" "}
                              <span className="font-mono text-sm underline underline-offset-2">
                                {receiverAddr.postalCode}
                              </span>
                            </p>
                            <p className="uppercase text-[10px] font-bold">
                              {receiverAddr.country}
                            </p>
                            {receiverAddr.additionalInfo && (
                              <p className="text-[9px] italic text-gray-700 mt-0.5">
                                Note: {receiverAddr.additionalInfo}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-[10px] font-mono text-gray-600 mt-0.5">
                            {s.destinationCountry} — Street address not recorded
                          </p>
                        )}
                      </div>

                      {/* Package Specifications Grid */}
                      <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono mb-2">
                        <div className="border border-black px-2 py-1">
                          <span className="block text-[7.5px] uppercase text-gray-600 font-bold">
                            Package / Piece
                          </span>
                          <strong className="text-[11px]">{boxLabel}</strong>
                        </div>
                        <div className="border border-black px-2 py-1">
                          <span className="block text-[7.5px] uppercase text-gray-600 font-bold">
                            Dimensions
                          </span>
                          <strong className="text-[10px]">
                            {formatBoxDims(pkg)}
                          </strong>
                        </div>
                        <div className="border border-black px-2 py-1">
                          <span className="block text-[7.5px] uppercase text-gray-600 font-bold">
                            Actual Weight
                          </span>
                          <strong className="text-[11px]">
                            {formatBoxActualWeight(pkg, s, totalBoxes)}
                          </strong>
                        </div>
                        <div className="border border-black px-2 py-1">
                          <span className="block text-[7.5px] uppercase text-gray-600 font-bold">
                            DIM Weight
                          </span>
                          <strong className="text-[11px]">
                            {formatDimWeight(pkg)}
                          </strong>
                        </div>
                        <div className="border border-black px-2 py-1 col-span-2 flex items-center justify-between bg-slate-50 print:bg-slate-50">
                          <span className="text-[8px] uppercase text-gray-700 font-bold">
                            Chargeable Weight:
                          </span>
                          <strong className="text-[11px]">
                            {formatChargeableWeight(pkg)}
                          </strong>
                        </div>
                      </div>

                      {pkg?.description && (
                        <p className="text-[9px] text-gray-900 border border-gray-300 px-2 py-1 mb-1.5 break-words">
                          <strong className="font-mono uppercase text-[8px] mr-1">Contents:</strong>
                          {pkg.description}
                        </p>
                      )}

                      {airlineInfo && (
                        <p className="text-[8.5px] font-mono text-gray-700 truncate">
                          {airlineInfo}
                        </p>
                      )}
                    </div>

                    {/* Footer: Scannable Code 128 Barcode */}
                    <div className="pt-2 border-t-2 border-black text-center">
                      <div className="flex justify-center overflow-hidden">
                        <TrackingBarcode
                          value={s.trackingNumber}
                          height={labelSize === "4x6" ? 42 : 52}
                          barWidth={labelSize === "4x6" ? 1.5 : 2.0}
                          className="max-w-full"
                        />
                      </div>
                      <p className="font-mono text-[10px] font-black tracking-[0.2em] text-black mt-0.5">
                        {s.trackingNumber}
                      </p>
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* ================= OPTION 2: FULL SHIPMENT DOCUMENTS ================= */}
          {mode === "documents" && (
            <div className="space-y-8 max-w-4xl mx-auto print:max-w-none print:space-y-0">
              {shipments.map((s, idx) => {
                const sender = getSenderDetails(s.notifications);
                const receiverAddr = getReceiverAddress(s.notifications);
                const senderAddrLine = formatExportSenderAddress(s);
                const receiverAddrLine = formatExportDeliveryAddress(s);
                const boxes = expandShipmentBoxes([s]);
                const airlineInfo = formatExportAirlineInfo(s);
                const carrierInfo = formatExportCarrierInfo(s);
                const isLast = idx === shipments.length - 1;

                return (
                  <article
                    key={s.id ?? s.trackingNumber}
                    data-testid="shipment-document-card"
                    className={`bg-white text-gray-900 rounded-xl border border-gray-300 shadow-lg p-6 sm:p-8 space-y-5 print:rounded-none print:shadow-none print:border-0 print:p-0 ${
                      !isLast ? "print:break-after-page" : ""
                    }`}
                    style={!isLast ? { pageBreakAfter: "always" } : undefined}
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[#032B73] pb-4">
                      <div>
                        <ShipplixLogo variant="horizontal" textColor="text-[#032B73]" size="sm" />
                        <h1 className="text-xl font-black text-[#032B73] mt-2">
                          Full Shipment Handling Document
                        </h1>
                        <p className="text-[11px] font-mono text-gray-500">
                          Destination Agent Copy • Generated {generatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="block text-[10px] font-mono uppercase text-gray-500">
                            Tracking Number
                          </span>
                          <span className="font-mono text-lg font-black text-[#032B73]">
                            {s.trackingNumber}
                          </span>
                          <span className="block text-[10px] font-mono text-gray-500">
                            REF: {s.referenceNumber || "—"}
                          </span>
                        </div>
                        <TrackingQRCode value={s.trackingNumber} size={64} />
                      </div>
                    </div>

                    {/* A. Shipment Identification */}
                    <section className="space-y-2">
                      <h2 className="text-xs font-black uppercase tracking-wider text-[#032B73] border-b border-gray-200 pb-1">
                        A. Shipment Identification
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Booking Date</span>
                          <strong className="font-mono">{s.bookingDate || "Not recorded"}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Expected Delivery</span>
                          <strong className="font-mono">{s.expectedDeliveryDate || "Not recorded"}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Origin → Destination</span>
                          <strong>
                            {s.originCountry || "—"} → {s.destinationCountry || "—"}
                            {s.portGateway ? ` (${s.portGateway})` : ""}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Service Type</span>
                          <strong className="uppercase">{s.serviceType}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Current Status</span>
                          <strong>{getExportMilestoneLabel(s)}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Total Packages</span>
                          <strong className="font-mono">{boxes.length}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">Shipment Weight</span>
                          <strong className="font-mono">{s.weight ? `${s.weight} kg` : "Not recorded"}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-gray-400 block">On Hold</span>
                          <strong>{s.isPaused ? "YES" : "NO"}</strong>
                        </div>
                      </div>
                      {(airlineInfo || carrierInfo) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100 text-xs font-mono">
                          {airlineInfo && (
                            <div>
                              <span className="text-[10px] uppercase text-gray-400 block">Airline & MAWB</span>
                              <strong>{airlineInfo}</strong>
                            </div>
                          )}
                          {carrierInfo && (
                            <div>
                              <span className="text-[10px] uppercase text-gray-400 block">Domestic Handover Carrier</span>
                              <strong>{carrierInfo}</strong>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    {/* B & C. Sender & Receiver */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <section className="border border-gray-300 rounded-lg p-3.5 space-y-1 text-xs">
                        <h2 className="text-[11px] font-black uppercase tracking-wider text-[#032B73] border-b border-gray-200 pb-1 mb-2">
                          B. Sender Information
                        </h2>
                        <p><strong>Name:</strong> {s.senderName || "Not recorded"}</p>
                        <p><strong>Phone:</strong> {sender?.phoneNumber || "Not recorded"}</p>
                        <p><strong>Email:</strong> {sender?.email || "Not recorded"}</p>
                        <p><strong>Address:</strong> {senderAddrLine || "Not recorded"}</p>
                        <p><strong>City / State:</strong> {[sender?.city, sender?.state].filter(Boolean).join(", ") || "Not recorded"}</p>
                        <p><strong>Postal Code:</strong> {sender?.postalCode || "Not recorded"}</p>
                        <p><strong>Country:</strong> {sender?.country || s.originCountry || "Not recorded"}</p>
                      </section>

                      <section className="border border-gray-300 rounded-lg p-3.5 space-y-1 text-xs">
                        <h2 className="text-[11px] font-black uppercase tracking-wider text-[#032B73] border-b border-gray-200 pb-1 mb-2">
                          C. Receiver Information
                        </h2>
                        <p><strong>Name:</strong> {s.receiverName || "Not recorded"}</p>
                        <p><strong>Phone:</strong> {s.phoneNumber || "Not recorded"}</p>
                        <p><strong>Email:</strong> {receiverAddr?.email || "Not recorded"}</p>
                        <p><strong>Address:</strong> {receiverAddrLine || "Not recorded"}</p>
                        <p><strong>City / State:</strong> {[receiverAddr?.city, receiverAddr?.state].filter(Boolean).join(", ") || "Not recorded"}</p>
                        <p><strong>Postal / ZIP:</strong> <span className="font-mono font-bold">{receiverAddr?.postalCode || "Not recorded"}</span></p>
                        <p><strong>Country:</strong> {receiverAddr?.country || s.destinationCountry || "Not recorded"}</p>
                      </section>
                    </div>

                    {/* D. Package Breakdown */}
                    <section className="space-y-2">
                      <h2 className="text-xs font-black uppercase tracking-wider text-[#032B73] border-b border-gray-200 pb-1">
                        D. Package / Carton Breakdown
                      </h2>
                      <div className="overflow-x-auto border border-gray-300 rounded-lg">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100 border-b border-gray-300 font-mono text-[10px] uppercase text-gray-600">
                              <th className="py-2 px-3">Box</th>
                              <th className="py-2 px-3">Description / Contents</th>
                              <th className="py-2 px-3">Dimensions</th>
                              <th className="py-2 px-3">Actual Weight</th>
                              <th className="py-2 px-3">DIM Weight</th>
                              <th className="py-2 px-3">Chargeable Wt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 font-mono">
                            {boxes.map((box) => (
                              <tr key={box.key}>
                                <td className="py-2 px-3 font-bold text-[#032B73] whitespace-nowrap">
                                  {box.boxLabel}
                                </td>
                                <td className="py-2 px-3 font-sans text-gray-800">
                                  {box.pkg?.description || "Not recorded"}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">
                                  {formatBoxDims(box.pkg)}
                                </td>
                                <td className="py-2 px-3 font-bold whitespace-nowrap">
                                  {formatBoxActualWeight(box.pkg, s, box.totalBoxes)}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">
                                  {formatDimWeight(box.pkg)}
                                </td>
                                <td className="py-2 px-3 font-bold whitespace-nowrap">
                                  {formatChargeableWeight(box.pkg)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-[10px] text-gray-500">
                        Missing box dimensions or weights are shown as &ldquo;Not recorded&rdquo; and are never fabricated. Volumetric weight uses divisor 139 (in → lbs) or 5000 (cm → kg). Chargeable weight is calculated only when both actual weight and complete dimensions exist.
                      </p>
                    </section>

                    {s.shipmentNotes && (
                      <section className="bg-slate-50 border border-gray-300 rounded-lg p-3 text-xs">
                        <span className="text-[10px] font-mono uppercase font-bold text-gray-500 block">
                          Shipment Notes
                        </span>
                        <p className="mt-0.5 italic text-gray-800">{s.shipmentNotes}</p>
                      </section>
                    )}

                    {/* Barcode & Warehouse Receiving Sign-off */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t-2 border-gray-300 items-end break-inside-avoid">
                      <div className="text-center sm:text-left">
                        <TrackingBarcode value={s.trackingNumber} height={42} barWidth={1.6} />
                        <p className="font-mono text-[10px] font-bold tracking-widest mt-1">
                          {s.trackingNumber}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-[10px] font-mono text-gray-600">
                        <div className="border-b border-gray-400 pb-4">Received By:</div>
                        <div className="border-b border-gray-400 pb-4">Date / Time:</div>
                        <div className="border-b border-gray-400 pb-4">Condition:</div>
                        <div className="border-b border-gray-400 pb-4">Signature:</div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* ================= OPTION 3: CONSOLIDATED SHIPMENT MANIFEST ================= */}
          {mode === "manifest" && (
            <div className="bg-white text-gray-900 rounded-xl border border-gray-200 shadow-2xl p-5 sm:p-8 space-y-5 max-w-[1200px] mx-auto print:max-w-none print:shadow-none print:border-0 print:rounded-none print:p-0">
              {/* Branded Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#032B73] pb-4">
                <div>
                  <ShipplixLogo variant="horizontal" textColor="text-[#032B73]" size="sm" />
                  <h1 className="text-xl font-black text-[#032B73] mt-1">
                    Consolidated Shipment Manifest
                  </h1>
                  <p className="text-[11px] text-gray-500 font-mono">
                    Internal Operations &amp; Destination Distribution Copy — Shipplix Services Co. Ltd.
                  </p>
                </div>
                <div className="text-left sm:text-right font-mono text-[11px] text-gray-700 bg-slate-50 border border-gray-200 rounded-lg px-4 py-2.5 print:bg-white">
                  <p>Generated: <strong>{generatedAt}</strong></p>
                  <p>Selected Shipments: <strong className="text-[#032B73]">{manifestTotals.totalShipments}</strong></p>
                  {adminEmail && <p>Prepared By: <strong>{adminEmail}</strong></p>}
                </div>
              </div>

              {/* Consolidated Table */}
              <div className="overflow-x-auto border border-gray-300 rounded-lg">
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-[#032B73] text-white font-mono uppercase tracking-wide print:bg-slate-800">
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Tracking #</th>
                      <th className="py-2 px-2">Sender</th>
                      <th className="py-2 px-2">Receiver</th>
                      <th className="py-2 px-2">Phone</th>
                      <th className="py-2 px-2">Destination Address</th>
                      <th className="py-2 px-2">Postal/ZIP</th>
                      <th className="py-2 px-2 text-center">Pkgs</th>
                      <th className="py-2 px-2">Dimensions</th>
                      <th className="py-2 px-2">Actual Wt</th>
                      <th className="py-2 px-2">DIM Wt</th>
                      <th className="py-2 px-2">Chargeable</th>
                      <th className="py-2 px-2">Service</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {shipments.map((s, idx) => {
                      const addr = getReceiverAddress(s.notifications);
                      const destAddress = formatExportDeliveryAddress(s);
                      const dims = formatExportDimensionsList(s);
                      const boxActual = formatExportBoxActualWeight(s);
                      const dimWt = formatExportDimWeight(s);
                      const chgWt = formatExportChargeableWeight(s);
                      const savedBoxes = getShipmentPackages(s.notifications);
                      const pkgCount = Math.max(
                        Number.isFinite(Number(s.numberOfPackages)) ? Number(s.numberOfPackages) : 0,
                        savedBoxes.length
                      );

                      return (
                        <tr
                          key={s.id ?? s.trackingNumber}
                          className={`break-inside-avoid ${idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}`}
                        >
                          <td className="py-2 px-2 font-mono font-bold text-gray-600">{idx + 1}</td>
                          <td className="py-2 px-2 font-mono font-bold text-[#032B73] whitespace-nowrap">
                            {s.trackingNumber}
                          </td>
                          <td className="py-2 px-2">{s.senderName || "—"}</td>
                          <td className="py-2 px-2 font-semibold">{s.receiverName || "—"}</td>
                          <td className="py-2 px-2 font-mono whitespace-nowrap">{s.phoneNumber || "—"}</td>
                          <td className="py-2 px-2 max-w-[180px] break-words">
                            {destAddress || s.destinationCountry || "—"}
                          </td>
                          <td className="py-2 px-2 font-mono font-bold whitespace-nowrap">
                            {addr?.postalCode || "—"}
                          </td>
                          <td className="py-2 px-2 font-mono font-bold text-center">{pkgCount}</td>
                          <td className="py-2 px-2 font-mono">{dims || "Not recorded"}</td>
                          <td className="py-2 px-2 font-mono font-bold whitespace-nowrap">
                            {boxActual || (s.weight ? `${s.weight} kg` : "—")}
                          </td>
                          <td className="py-2 px-2 font-mono whitespace-nowrap">
                            {dimWt || "—"}
                          </td>
                          <td className="py-2 px-2 font-mono font-bold whitespace-nowrap">
                            {chgWt || "—"}
                          </td>
                          <td className="py-2 px-2 uppercase font-bold whitespace-nowrap">
                            {s.serviceType}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 break-inside-avoid">
                <div className="border-2 border-[#032B73] rounded-lg p-3 bg-slate-50 print:bg-white">
                  <span className="block text-[9px] font-mono uppercase font-bold text-gray-500">
                    Total Shipments
                  </span>
                  <strong className="text-xl font-black text-[#032B73]">
                    {manifestTotals.totalShipments}
                  </strong>
                </div>
                <div className="border-2 border-[#032B73] rounded-lg p-3 bg-slate-50 print:bg-white">
                  <span className="block text-[9px] font-mono uppercase font-bold text-gray-500">
                    Total Packages
                  </span>
                  <strong className="text-xl font-black text-[#032B73]">
                    {manifestTotals.totalPackages}
                  </strong>
                </div>
                <div className="border-2 border-gray-300 rounded-lg p-3 bg-slate-50 print:bg-white">
                  <span className="block text-[9px] font-mono uppercase font-bold text-gray-500">
                    Total Actual Weight
                  </span>
                  <div className="text-xs font-mono font-black text-gray-900 mt-1 space-y-0.5">
                    {manifestTotals.hasRecordedBoxActualLbs && (
                      <p>{formatMeasurement(manifestTotals.totalBoxActualLbs)} lbs (box)</p>
                    )}
                    {manifestTotals.hasRecordedBoxActualKg && (
                      <p>{formatMeasurement(manifestTotals.totalBoxActualKg)} kg (box)</p>
                    )}
                    <p className="text-[11px] text-gray-700">
                      {formatMeasurement(manifestTotals.totalShipmentWeightKg)} kg (shipment total)
                    </p>
                  </div>
                </div>
                <div className="border-2 border-gray-300 rounded-lg p-3 bg-slate-50 print:bg-white">
                  <span className="block text-[9px] font-mono uppercase font-bold text-gray-500">
                    Total Chargeable Weight
                  </span>
                  <div className="text-xs font-mono font-black text-gray-900 mt-1 space-y-0.5">
                    {manifestTotals.hasRecordedChargeableLbs && (
                      <p>{formatMeasurement(manifestTotals.totalChargeableLbs)} lbs</p>
                    )}
                    {manifestTotals.hasRecordedChargeableKg && (
                      <p>{formatMeasurement(manifestTotals.totalChargeableKg)} kg</p>
                    )}
                    {!manifestTotals.hasRecordedChargeableLbs && !manifestTotals.hasRecordedChargeableKg && (
                      <p className="text-gray-500 font-semibold">Not recorded</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-300 pt-3 flex flex-col sm:flex-row justify-between gap-2 text-[10px] font-mono text-gray-500">
                <span>Confidential Internal Manifest — Shipplix Services Co. Ltd.</span>
                <span>{manifestTotals.totalShipments} shipment(s) • {manifestTotals.totalPackages} package(s)</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
