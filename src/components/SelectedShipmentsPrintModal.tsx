import React, { useEffect } from "react";
import { Printer, X, Eraser, MapPin, Package, Scale } from "lucide-react";
import { Shipment } from "../types.js";
import ShipplixLogo from "./ShipplixLogo.tsx";
import {
  formatExportAirlineInfo,
  formatExportCarrierInfo,
  formatExportDeliveryAddress,
  formatExportPackageDetails,
  getExportMilestoneLabel,
} from "../utils/shipmentExport.ts";

interface SelectedShipmentsPrintModalProps {
  shipments: Shipment[];
  adminEmail?: string;
  onClose: () => void;
  onClearSelection: () => void;
}

export default function SelectedShipmentsPrintModal({
  shipments,
  adminEmail,
  onClose,
  onClearSelection,
}: SelectedShipmentsPrintModalProps) {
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

  const totalWeightKg = shipments.reduce(
    (sum, s) => sum + (Number.isFinite(Number(s.weight)) ? Number(s.weight) : 0),
    0
  );
  const totalPackages = shipments.reduce(
    (sum, s) =>
      sum + (Number.isFinite(Number(s.numberOfPackages)) ? Number(s.numberOfPackages) : 0),
    0
  );
  const uniqueDestinations = Array.from(
    new Set(shipments.map((s) => s.destinationCountry).filter(Boolean))
  );
  const generatedAt = new Date().toLocaleString();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      id="shipplix-print-overlay"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex flex-col overflow-hidden print:static print:inset-auto print:bg-white print:backdrop-blur-none print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Selected Shipments Manifest"
    >
      {/* Non-printing toolbar */}
      <div className="print:hidden bg-[#032B73] text-white border-b-4 border-[#FFD700] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg">
        <div className="flex items-center space-x-3">
          <Printer className="h-5 w-5 text-[#FFD700] shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-black tracking-tight">
              Print Preview — Selected Shipments
            </h2>
            <p className="text-[11px] text-blue-200 font-mono">
              Showing exactly {shipments.length} selected{" "}
              {shipments.length === 1 ? "record" : "records"} ready for printing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="btn-print-manifest-now"
            type="button"
            onClick={handlePrint}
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

      {/* Scrollable preview canvas */}
      <div className="flex-1 overflow-y-auto bg-slate-200 p-4 sm:p-8 print:p-0 print:bg-white print:overflow-visible">
        <div
          id="shipplix-print-sheet"
          className="bg-white max-w-5xl mx-auto shadow-2xl rounded-xl border border-gray-200 p-6 sm:p-10 space-y-6 text-gray-900 print:max-w-none print:shadow-none print:border-0 print:rounded-none print:p-0"
        >
          {/* Branded Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#032B73] pb-5">
            <div className="space-y-2">
              <ShipplixLogo variant="horizontal" textColor="text-[#032B73]" size="sm" />
              <div className="pt-1">
                <h1 className="text-xl sm:text-2xl font-black text-[#032B73] tracking-tight">
                  Selected Shipment Manifest
                </h1>
                <p className="text-xs text-gray-500 font-mono">
                  Internal Operations & Dispatch Record — Shipplix Admin Portal
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono text-[11px] text-gray-600 space-y-1 bg-slate-50 border border-gray-200 rounded-lg px-4 py-3 print:bg-white">
              <p>
                <span className="text-gray-400">Generated:</span>{" "}
                <strong className="text-gray-900">{generatedAt}</strong>
              </p>
              <p>
                <span className="text-gray-400">Selected Records:</span>{" "}
                <strong className="text-[#032B73]">{shipments.length}</strong>
              </p>
              {adminEmail && (
                <p>
                  <span className="text-gray-400">Prepared By:</span>{" "}
                  <strong className="text-gray-900">{adminEmail}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-gray-200 rounded-lg p-3 bg-slate-50 print:bg-white">
              <p className="text-[10px] font-mono uppercase text-gray-500">
                Selected Shipments
              </p>
              <p className="text-lg font-black text-[#032B73] mt-0.5">
                {shipments.length}
              </p>
            </div>
            <div className="border border-gray-200 rounded-lg p-3 bg-slate-50 print:bg-white">
              <p className="text-[10px] font-mono uppercase text-gray-500 flex items-center gap-1">
                <Scale className="h-3 w-3" />
                Total Weight
              </p>
              <p className="text-lg font-black text-gray-900 mt-0.5">
                {Number(totalWeightKg.toFixed(2))} KG
              </p>
            </div>
            <div className="border border-gray-200 rounded-lg p-3 bg-slate-50 print:bg-white">
              <p className="text-[10px] font-mono uppercase text-gray-500 flex items-center gap-1">
                <Package className="h-3 w-3" />
                Total Packages
              </p>
              <p className="text-lg font-black text-gray-900 mt-0.5">
                {totalPackages} Pcs
              </p>
            </div>
            <div className="border border-gray-200 rounded-lg p-3 bg-slate-50 print:bg-white">
              <p className="text-[10px] font-mono uppercase text-gray-500 flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                Destinations
              </p>
              <p className="text-xs font-bold text-gray-900 mt-1 leading-snug">
                {uniqueDestinations.join(", ") || "—"}
              </p>
            </div>
          </div>

          {/* Printable Shipment Records List */}
          <div className="space-y-3">
            {shipments.map((s, idx) => {
              const deliveryAddress = formatExportDeliveryAddress(s);
              const packageDetails = formatExportPackageDetails(s);
              const airlineInfo = formatExportAirlineInfo(s);
              const carrierInfo = formatExportCarrierInfo(s);
              const statusLabel = getExportMilestoneLabel(s);

              return (
                <article
                  key={s.trackingNumber}
                  className="border border-gray-300 rounded-lg overflow-hidden break-inside-avoid"
                >
                  {/* Record Header Row */}
                  <div className="bg-slate-100 border-b border-gray-300 px-4 py-2 flex flex-wrap items-center justify-between gap-2 print:bg-slate-100">
                    <div className="flex items-center space-x-3">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#032B73] text-white font-mono text-[11px] font-bold">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-mono text-sm font-black text-[#032B73]">
                          {s.trackingNumber}
                        </span>
                        <span className="ml-2 text-[11px] font-mono text-gray-500">
                          REF: {s.referenceNumber}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border border-gray-300 bg-white text-gray-800">
                        {s.serviceType}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          s.currentMilestoneIndex === 23
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                            : s.isPaused
                            ? "bg-red-50 text-red-800 border-red-300"
                            : "bg-blue-50 text-blue-800 border-blue-300"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>

                  {/* Record Details Grid */}
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-xs">
                    <div>
                      <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                        Sender / Customer
                      </p>
                      <p className="font-bold text-gray-900 mt-0.5">{s.senderName || "—"}</p>
                      <p className="text-[11px] text-gray-600 mt-0.5">
                        Origin: {s.originCountry || "Nigeria"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                        Receiver / Consignee
                      </p>
                      <p className="font-bold text-gray-900 mt-0.5">{s.receiverName || "—"}</p>
                      {s.phoneNumber && (
                        <p className="text-[11px] font-mono text-gray-700 mt-0.5">
                          Tel: {s.phoneNumber}
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                        Destination & Specs
                      </p>
                      <p className="font-bold text-gray-900 mt-0.5">
                        {s.destinationCountry || "—"}
                        {s.portGateway ? ` (${s.portGateway})` : ""}
                      </p>
                      <p className="text-[11px] font-mono text-gray-700 mt-0.5">
                        {s.weight} KG • {s.numberOfPackages} Package(s)
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                        Schedule
                      </p>
                      <p className="text-[11px] font-mono text-gray-800 mt-0.5">
                        Booked: <strong>{s.bookingDate || "—"}</strong>
                      </p>
                      <p className="text-[11px] font-mono text-gray-800">
                        ETA: <strong>{s.expectedDeliveryDate || "—"}</strong>
                      </p>
                    </div>

                    {deliveryAddress && (
                      <div className="sm:col-span-2">
                        <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                          Delivery Address (Internal)
                        </p>
                        <p className="text-[11px] text-gray-800 mt-0.5 leading-snug">
                          {deliveryAddress}
                        </p>
                      </div>
                    )}

                    {packageDetails && (
                      <div className="sm:col-span-2 lg:col-span-3">
                        <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                          Package / Carton Measurements
                        </p>
                        <p className="text-[11px] font-mono text-gray-800 mt-0.5">
                          {packageDetails}
                        </p>
                      </div>
                    )}

                    {airlineInfo && (
                      <div className="sm:col-span-2 lg:col-span-3">
                        <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                          International Airline & MAWB
                        </p>
                        <p className="text-[11px] font-mono text-gray-800 mt-0.5">
                          {airlineInfo}
                        </p>
                      </div>
                    )}

                    {carrierInfo && (
                      <div className="sm:col-span-2 lg:col-span-3">
                        <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                          Domestic Handover Carrier
                        </p>
                        <p className="text-[11px] font-mono text-gray-800 mt-0.5">
                          {carrierInfo}
                        </p>
                      </div>
                    )}

                    {s.shipmentNotes && (
                      <div className="sm:col-span-2 lg:col-span-3 bg-slate-50 border border-gray-200 rounded px-3 py-2 print:bg-white">
                        <p className="text-[10px] font-mono uppercase text-gray-400 font-bold">
                          Shipment Notes
                        </p>
                        <p className="text-[11px] text-gray-800 italic mt-0.5">
                          {s.shipmentNotes}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Document Footer */}
          <div className="border-t border-gray-300 pt-4 flex flex-col sm:flex-row justify-between gap-2 text-[10px] font-mono text-gray-500">
            <span>
              Confidential Internal Operations Report — Shipplix Services Co. Ltd.
            </span>
            <span>
              Exported {shipments.length} selected{" "}
              {shipments.length === 1 ? "record" : "records"} • Generated {generatedAt}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
