import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plane,
  Search,
  ChevronDown,
  Save,
  Trash2,
  RefreshCw,
  AlertCircle,
  Check,
  Link2,
  ExternalLink,
  Calendar,
  MapPin,
  Users,
} from "lucide-react";
import {
  AirlineName,
  INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
  InternationalFlightInfo,
  Shipment,
} from "../types.js";
import {
  AIRLINE_OPTIONS,
  ConsolidatedMawbGroup,
  OFFICIAL_AIRLINE_TRACKING_URLS,
  createConsolidationGroupId,
  getDisplayAirlineName,
  normalizeMawbKey,
} from "../utils/internationalFlight.ts";
import { sanitizeHttpsUrl } from "../utils/thirdPartyCarrier.ts";

export interface SaveInternationalFlightOptions {
  targetTrackingNumbers: string[];
  updateAllLinked: boolean;
}

interface InternationalFlightCardProps {
  shipment: Shipment;
  allShipments: Shipment[];
  consolidatedGroups: ConsolidatedMawbGroup[];
  savedInfo: InternationalFlightInfo | null;
  isPreDepartureOnly: boolean;
  saving: boolean;
  removing: boolean;
  onSave: (
    info: InternationalFlightInfo,
    options: SaveInternationalFlightOptions
  ) => Promise<boolean>;
  onRemove: (removeFromAllLinked: boolean, linkedTrackingNumbers: string[]) => Promise<boolean>;
}

interface FlightFormState {
  airlineName: AirlineName;
  customAirlineName: string;
  mawbNumber: string;
  flightNumber: string;
  originAirport: string;
  destinationAirport: string;
  scheduledDepartureDate: string;
  actualDepartureDate: string;
  trackingUrl: string;
  departureConfirmed: boolean;
  consolidationGroupId: string;
}

function toFormState(info: InternationalFlightInfo | null, shipment: Shipment): FlightFormState {
  if (info) {
    return {
      airlineName: info.airlineName,
      customAirlineName: info.customAirlineName || "",
      mawbNumber: info.mawbNumber || "",
      flightNumber: info.flightNumber || "",
      originAirport: info.originAirport || "Lagos – LOS",
      destinationAirport:
        info.destinationAirport ||
        (shipment.portGateway ? shipment.portGateway : ""),
      scheduledDepartureDate: info.scheduledDepartureDate || "",
      actualDepartureDate: info.actualDepartureDate || "",
      trackingUrl: info.trackingUrl || "",
      departureConfirmed: Boolean(info.departureConfirmed),
      consolidationGroupId: info.consolidationGroupId || "",
    };
  }
  return {
    airlineName: "Delta Air Lines",
    customAirlineName: "",
    mawbNumber: "",
    flightNumber: "",
    originAirport: "Lagos – LOS",
    destinationAirport: shipment.portGateway ? shipment.portGateway : "",
    scheduledDepartureDate: "",
    actualDepartureDate: "",
    trackingUrl: "",
    departureConfirmed: false,
    consolidationGroupId: "",
  };
}

export default function InternationalFlightCard({
  shipment,
  allShipments,
  consolidatedGroups,
  savedInfo,
  isPreDepartureOnly,
  saving,
  removing,
  onSave,
  onRemove,
}: InternationalFlightCardProps) {
  const [form, setForm] = useState<FlightFormState>(() => toFormState(savedInfo, shipment));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeAllLinked, setRemoveAllLinked] = useState(false);

  // Searchable airline dropdown state
  const [airlineOpen, setAirlineOpen] = useState(false);
  const [airlineSearch, setAirlineSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Consolidated MAWB linking state
  const [updateAllLinked, setUpdateAllLinked] = useState(true);
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [awbFilter, setAwbFilter] = useState("");
  const [selectedAdditionalAwbs, setSelectedAdditionalAwbs] = useState<string[]>([]);

  const hasReachedDeparture =
    shipment.currentMilestoneIndex >= INTERNATIONAL_DEPARTURE_MILESTONE_INDEX;

  // Sync form when switching shipments or after saving/removing
  useEffect(() => {
    setForm(toFormState(savedInfo, shipment));
    setValidationError(null);
    setConfirmRemove(false);
    setRemoveAllLinked(false);
    setSelectedAdditionalAwbs([]);
    setShowLinkPicker(false);
    setAwbFilter("");
    setUpdateAllLinked(true);
    setAirlineOpen(false);
    setAirlineSearch("");
  }, [shipment.trackingNumber, savedInfo?.updatedAt, Boolean(savedInfo), shipment.currentMilestoneIndex]);

  // Close searchable airline dropdown on outside click or Escape
  useEffect(() => {
    if (!airlineOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAirlineOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAirlineOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [airlineOpen]);

  useEffect(() => {
    if (airlineOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [airlineOpen]);

  const filteredAirlines = useMemo(() => {
    const q = airlineSearch.trim().toLowerCase();
    if (!q) return AIRLINE_OPTIONS;
    return AIRLINE_OPTIONS.filter((a) => a.toLowerCase().includes(q));
  }, [airlineSearch]);

  // Other shipments already sharing the saved MAWB
  const linkedGroup = useMemo(() => {
    if (!savedInfo?.mawbNumber) return null;
    const key = normalizeMawbKey(savedInfo.mawbNumber);
    return consolidatedGroups.find((g) => g.mawbKey === key) || null;
  }, [consolidatedGroups, savedInfo?.mawbNumber]);

  const otherLinkedAwbs = useMemo(() => {
    if (!linkedGroup) return [];
    return linkedGroup.trackingNumbers.filter((tn) => tn !== shipment.trackingNumber);
  }, [linkedGroup, shipment.trackingNumber]);

  // Matching group for the currently typed MAWB (to help link shipments into an existing MAWB)
  const matchingTypedGroup = useMemo(() => {
    const key = normalizeMawbKey(form.mawbNumber);
    if (!key) return null;
    return consolidatedGroups.find((g) => g.mawbKey === key) || null;
  }, [consolidatedGroups, form.mawbNumber]);

  const availableAdditionalShipments = useMemo(() => {
    const alreadyLinked = new Set([
      shipment.trackingNumber,
      ...(matchingTypedGroup ? matchingTypedGroup.trackingNumbers : []),
    ]);
    const q = awbFilter.trim().toLowerCase();
    return allShipments.filter((s) => {
      if (alreadyLinked.has(s.trackingNumber)) return false;
      if (!q) return true;
      return (
        s.trackingNumber.toLowerCase().includes(q) ||
        s.senderName.toLowerCase().includes(q) ||
        s.receiverName.toLowerCase().includes(q) ||
        s.destinationCountry.toLowerCase().includes(q)
      );
    });
  }, [allShipments, shipment.trackingNumber, matchingTypedGroup, awbFilter]);

  const isVisibleToCustomer = Boolean(
    hasReachedDeparture &&
      savedInfo &&
      !isPreDepartureOnly &&
      savedInfo.departureConfirmed &&
      savedInfo.actualDepartureDate?.trim()
  );

  const officialDefaultUrl = OFFICIAL_AIRLINE_TRACKING_URLS[form.airlineName];

  const handleLinkExistingGroup = (mawbKey: string) => {
    if (!mawbKey) return;
    const group = consolidatedGroups.find((g) => g.mawbKey === mawbKey);
    if (!group) return;
    setForm({
      airlineName: group.info.airlineName,
      customAirlineName: group.info.customAirlineName || "",
      mawbNumber: group.info.mawbNumber,
      flightNumber: group.info.flightNumber || "",
      originAirport: group.info.originAirport || "Lagos – LOS",
      destinationAirport: group.info.destinationAirport || "",
      scheduledDepartureDate: group.info.scheduledDepartureDate || "",
      actualDepartureDate: group.info.actualDepartureDate || "",
      trackingUrl: group.info.trackingUrl || "",
      departureConfirmed: hasReachedDeparture && Boolean(group.info.departureConfirmed),
      consolidationGroupId: group.info.consolidationGroupId || "",
    });
    setValidationError(null);
  };

  const toggleAdditionalAwb = (trackingNumber: string) => {
    setSelectedAdditionalAwbs((prev) =>
      prev.includes(trackingNumber)
        ? prev.filter((tn) => tn !== trackingNumber)
        : [...prev, trackingNumber]
    );
  };

  const handleSaveClick = async () => {
    setValidationError(null);

    if (!form.mawbNumber.trim()) {
      setValidationError("Please enter the Master Air Waybill (MAWB) number.");
      return;
    }

    if (form.airlineName === "Other" && !form.customAirlineName.trim()) {
      setValidationError("Please enter the custom airline name when 'Other' is selected.");
      return;
    }

    if (form.trackingUrl.trim() && !sanitizeHttpsUrl(form.trackingUrl)) {
      setValidationError("Tracking URL must be a valid link starting with https://");
      return;
    }

    if (form.departureConfirmed && !form.actualDepartureDate.trim()) {
      setValidationError(
        "Please enter the Actual Departure Date before confirming departure."
      );
      return;
    }

    const groupId =
      form.consolidationGroupId.trim() ||
      matchingTypedGroup?.consolidationGroupId ||
      createConsolidationGroupId(form.mawbNumber);

    const payload: InternationalFlightInfo = {
      airlineName: form.airlineName,
      mawbNumber: form.mawbNumber.trim(),
      ...(form.airlineName === "Other"
        ? { customAirlineName: form.customAirlineName.trim() }
        : {}),
      ...(form.flightNumber.trim()
        ? { flightNumber: form.flightNumber.trim().toUpperCase() }
        : {}),
      ...(form.originAirport.trim() ? { originAirport: form.originAirport.trim() } : {}),
      ...(form.destinationAirport.trim()
        ? { destinationAirport: form.destinationAirport.trim() }
        : {}),
      ...(form.scheduledDepartureDate.trim()
        ? { scheduledDepartureDate: form.scheduledDepartureDate.trim() }
        : {}),
      ...(form.actualDepartureDate.trim()
        ? { actualDepartureDate: form.actualDepartureDate.trim() }
        : {}),
      ...(form.trackingUrl.trim()
        ? { trackingUrl: sanitizeHttpsUrl(form.trackingUrl)! }
        : {}),
      departureConfirmed: hasReachedDeparture && form.departureConfirmed,
      consolidationGroupId: groupId,
      updatedAt: new Date().toISOString(),
    };

    const targetSet = new Set<string>([shipment.trackingNumber, ...selectedAdditionalAwbs]);
    if (updateAllLinked && otherLinkedAwbs.length > 0) {
      otherLinkedAwbs.forEach((tn) => targetSet.add(tn));
    }

    const ok = await onSave(payload, {
      targetTrackingNumbers: Array.from(targetSet),
      updateAllLinked: updateAllLinked && otherLinkedAwbs.length > 0,
    });

    if (ok) {
      setSelectedAdditionalAwbs([]);
      setShowLinkPicker(false);
    }
  };

  const handleConfirmRemove = async () => {
    const ok = await onRemove(removeAllLinked, otherLinkedAwbs);
    if (ok) {
      setConfirmRemove(false);
      setRemoveAllLinked(false);
    }
  };

  return (
    <div
      id="admin-international-flight-section"
      className="rounded-xl border-2 border-[#FFD700] bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-start sm:items-center space-x-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
            <Plane className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
              INTERNATIONAL AIRLINE &amp; CARGO DETAILS
            </h4>
            <p className="text-[11px] text-gray-500">
              Linked to{" "}
              <span className="font-mono font-bold text-[#032B73]">
                {shipment.trackingNumber}
              </span>
              . Saving airline info does not automatically change the Shipplix milestone status.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {savedInfo && (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border w-fit ${
                isVisibleToCustomer
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : "bg-amber-100 text-amber-800 border-amber-200"
              }`}
            >
              {isVisibleToCustomer
                ? "Departure Confirmed • Visible"
                : "Pre-Departure • Hidden"}
            </span>
          )}
        </div>
      </div>

      {/* Quick-link to an existing consolidated MAWB record */}
      {consolidatedGroups.length > 0 && (
        <div className="bg-white border border-blue-100 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex items-center space-x-1.5 text-[11px] font-bold text-[#032B73] shrink-0">
            <Link2 className="h-3.5 w-3.5" />
            <span>Link Existing MAWB:</span>
          </div>
          <select
            id="flight-link-existing-mawb"
            defaultValue=""
            onChange={(e) => {
              handleLinkExistingGroup(e.target.value);
              e.target.value = "";
            }}
            className="flex-grow bg-slate-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          >
            <option value="">
              -- Select an existing consolidated MAWB record to reuse --
            </option>
            {consolidatedGroups.map((g) => (
              <option key={g.mawbKey} value={g.mawbKey}>
                {g.mawbNumber} • {g.displayAirlineName}
                {g.flightNumber ? ` (${g.flightNumber})` : ""}
                {g.originAirport && g.destinationAirport
                  ? ` • ${g.originAirport} → ${g.destinationAirport}`
                  : ""}{" "}
                — {g.trackingNumbers.length} AWB{g.trackingNumbers.length === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>
      )}

      {validationError && (
        <div
          id="flight-info-error"
          className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-xs text-red-700 flex items-center space-x-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* A. Airline Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1 relative" ref={dropdownRef}>
          <label
            htmlFor="airline-dropdown-trigger"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
          >
            Airline Selection *
          </label>
          <button
            id="airline-dropdown-trigger"
            type="button"
            onClick={() => setAirlineOpen((prev) => !prev)}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold text-left flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          >
            <span className="truncate text-gray-900">{form.airlineName}</span>
            <ChevronDown
              className={`h-4 w-4 text-gray-400 shrink-0 transition-transform ${
                airlineOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {airlineOpen && (
            <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
              <div className="p-2 border-b border-gray-100 bg-slate-50 flex items-center space-x-2">
                <Search className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  id="airline-dropdown-search"
                  type="text"
                  placeholder="Search airlines..."
                  value={airlineSearch}
                  onChange={(e) => setAirlineSearch(e.target.value)}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>
              <div className="max-h-56 overflow-y-auto py-1">
                {filteredAirlines.length > 0 ? (
                  filteredAirlines.map((airline) => {
                    const isSelected = form.airlineName === airline;
                    return (
                      <button
                        key={airline}
                        type="button"
                        onClick={() => {
                          setForm({ ...form, airlineName: airline });
                          setAirlineOpen(false);
                          setAirlineSearch("");
                          setValidationError(null);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors ${
                          isSelected
                            ? "bg-[#032B73] text-[#FFD700] font-bold"
                            : "text-gray-700 hover:bg-blue-50"
                        }`}
                      >
                        <span className="truncate">{airline}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-3 text-xs text-gray-400 text-center">
                    No matching airline found. Select &ldquo;Other&rdquo; to enter a custom airline.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Custom airline name when Other is selected */}
        {form.airlineName === "Other" ? (
          <div className="space-y-1">
            <label
              htmlFor="airline-custom-name"
              className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
            >
              Custom Airline Name *
            </label>
            <input
              id="airline-custom-name"
              type="text"
              placeholder="Enter airline name"
              value={form.customAirlineName}
              onChange={(e) => {
                setValidationError(null);
                setForm({ ...form, customAirlineName: e.target.value });
              }}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
            />
          </div>
        ) : (
          <div className="space-y-1">
            <label
              htmlFor="flight-number-input"
              className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
            >
              Flight Number (Optional)
            </label>
            <input
              id="flight-number-input"
              type="text"
              placeholder="e.g. DL055, TK625, BA074"
              value={form.flightNumber}
              onChange={(e) => setForm({ ...form, flightNumber: e.target.value })}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#032B73]"
            />
          </div>
        )}

        {/* Flight number row when Other is selected */}
        {form.airlineName === "Other" && (
          <div className="space-y-1">
            <label
              htmlFor="flight-number-input-other"
              className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
            >
              Flight Number (Optional)
            </label>
            <input
              id="flight-number-input-other"
              type="text"
              placeholder="e.g. AF149"
              value={form.flightNumber}
              onChange={(e) => setForm({ ...form, flightNumber: e.target.value })}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#032B73]"
            />
          </div>
        )}

        {/* B. Master Air Waybill (MAWB) */}
        <div className="space-y-1 sm:col-span-2">
          <label
            htmlFor="flight-mawb-input"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
          >
            Master Air Waybill Number (MAWB) *
          </label>
          <input
            id="flight-mawb-input"
            type="text"
            placeholder="Any airline cargo reference format (e.g. 006-12345678, 235 9876 5432, 176-12345678)"
            value={form.mawbNumber}
            onChange={(e) => {
              setValidationError(null);
              setForm({ ...form, mawbNumber: e.target.value });
            }}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
        </div>

        {/* Origin & Destination Airports */}
        <div className="space-y-1">
          <label
            htmlFor="flight-origin-airport"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
          >
            <MapPin className="h-3 w-3 text-[#032B73]" />
            <span>Origin Airport</span>
          </label>
          <input
            id="flight-origin-airport"
            type="text"
            placeholder="e.g. Lagos – LOS"
            value={form.originAirport}
            onChange={(e) => setForm({ ...form, originAirport: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="flight-destination-airport"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
          >
            <MapPin className="h-3 w-3 text-[#032B73]" />
            <span>Destination Airport</span>
          </label>
          <input
            id="flight-destination-airport"
            type="text"
            placeholder="e.g. Houston – IAH"
            value={form.destinationAirport}
            onChange={(e) => setForm({ ...form, destinationAirport: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
        </div>

        {/* Scheduled & Actual Departure Dates */}
        <div className="space-y-1">
          <label
            htmlFor="flight-scheduled-date"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
          >
            <Calendar className="h-3 w-3 text-gray-500" />
            <span>Scheduled Departure Date</span>
          </label>
          <input
            id="flight-scheduled-date"
            type="date"
            value={form.scheduledDepartureDate}
            onChange={(e) => setForm({ ...form, scheduledDepartureDate: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="flight-actual-date"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
          >
            <Calendar className="h-3 w-3 text-[#032B73]" />
            <span>Actual Departure Date</span>
          </label>
          <input
            id="flight-actual-date"
            type="date"
            value={form.actualDepartureDate}
            onChange={(e) => {
              const val = e.target.value;
              setValidationError(null);
              setForm({
                ...form,
                actualDepartureDate: val,
                departureConfirmed: val.trim() ? form.departureConfirmed : false,
              });
            }}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
        </div>

        {/* Optional Airline Cargo Tracking URL */}
        <div className="space-y-1 sm:col-span-2">
          <label
            htmlFor="flight-tracking-url"
            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
          >
            Airline Cargo Tracking URL (Optional, https://)
          </label>
          <input
            id="flight-tracking-url"
            type="url"
            placeholder={
              officialDefaultUrl
                ? `Leave blank to use official link: ${officialDefaultUrl}`
                : "https://airline-cargo.example/track"
            }
            value={form.trackingUrl}
            onChange={(e) => {
              setValidationError(null);
              setForm({ ...form, trackingUrl: e.target.value });
            }}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
          />
          {officialDefaultUrl && !form.trackingUrl.trim() && (
            <a
              href={officialDefaultUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1 text-[10px] text-[#032B73] hover:underline font-semibold pt-0.5"
            >
              <span>Official default: {officialDefaultUrl}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
        </div>
      </div>

      {/* Explicit Departure Confirmation Control */}
      <div
        className={`rounded-lg border p-3 text-xs space-y-1 ${
          hasReachedDeparture && form.departureConfirmed && form.actualDepartureDate
            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
            : "bg-white border-gray-200 text-gray-700"
        }`}
      >
        <label className="flex items-start space-x-2.5 cursor-pointer">
          <input
            id="flight-confirm-departure"
            type="checkbox"
            disabled={!hasReachedDeparture}
            checked={hasReachedDeparture && form.departureConfirmed}
            onChange={(e) => {
              setValidationError(null);
              setForm({ ...form, departureConfirmed: e.target.checked });
            }}
            className="mt-0.5 h-4 w-4 accent-[#032B73] rounded"
          />
          <div>
            <span className="font-bold block">
              Confirm actual departure &amp; display International Flight Information to customer
            </span>
            <span className="text-[11px] text-gray-500 block mt-0.5">
              {hasReachedDeparture
                ? "Requires an Actual Departure Date. Uncheck to keep airline details saved privately before departure."
                : "Locked until this shipment reaches the International Departure milestone via Dispatch Status Update. Saved airline details remain hidden from the customer until then."}
            </span>
          </div>
        </label>
      </div>

      {/* Consolidated Cargo (Multiple Shipplix AWBs on one MAWB) */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 text-xs text-[#032B73] font-bold">
            <Users className="h-4 w-4 shrink-0" />
            <span>
              Consolidated Cargo Linking
              {otherLinkedAwbs.length > 0
                ? ` (${otherLinkedAwbs.length} other AWB${otherLinkedAwbs.length === 1 ? "" : "s"} linked to this MAWB)`
                : ""}
            </span>
          </div>
          <button
            id="btn-toggle-link-awbs"
            type="button"
            onClick={() => setShowLinkPicker((prev) => !prev)}
            className="text-[11px] font-bold text-[#032B73] bg-blue-50 hover:bg-blue-100 border border-[#032B73]/20 px-2.5 py-1 rounded-lg transition-colors"
          >
            {showLinkPicker
              ? "Hide AWB Picker"
              : selectedAdditionalAwbs.length > 0
                ? `Link Additional AWBs (${selectedAdditionalAwbs.length} selected)`
                : "+ Link Other Shipplix AWBs"}
          </button>
        </div>

        {otherLinkedAwbs.length > 0 && (
          <div className="space-y-1.5 border-t border-gray-100 pt-2">
            <div className="flex flex-wrap gap-1.5">
              {otherLinkedAwbs.map((tn) => (
                <span
                  key={tn}
                  className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-gray-200 text-[10px] font-mono font-bold text-[#032B73]"
                >
                  {tn}
                </span>
              ))}
            </div>
            <label className="flex items-center space-x-2 text-[11px] text-gray-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={updateAllLinked}
                onChange={(e) => setUpdateAllLinked(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#032B73]"
              />
              <span>
                Update all <strong>{otherLinkedAwbs.length + 1}</strong> linked shipments when saving changes to this MAWB
              </span>
            </label>
          </div>
        )}

        {showLinkPicker && (
          <div className="space-y-2 border-t border-gray-100 pt-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                id="flight-link-awb-search"
                type="text"
                placeholder="Search Shipplix AWBs, sender, receiver, or destination..."
                value={awbFilter}
                onChange={(e) => setAwbFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-lg">
              {availableAdditionalShipments.length > 0 ? (
                availableAdditionalShipments.map((s) => {
                  const checked = selectedAdditionalAwbs.includes(s.trackingNumber);
                  return (
                    <label
                      key={s.trackingNumber}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-blue-50/50 cursor-pointer"
                    >
                      <div className="flex items-center space-x-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAdditionalAwb(s.trackingNumber)}
                          className="h-3.5 w-3.5 accent-[#032B73] shrink-0"
                        />
                        <span className="font-mono font-bold text-[#032B73] shrink-0">
                          {s.trackingNumber}
                        </span>
                        <span className="text-gray-500 truncate">
                          {s.receiverName} • {s.destinationCountry}
                        </span>
                      </div>
                    </label>
                  );
                })
              ) : (
                <p className="text-[11px] text-gray-400 text-center py-3">
                  No additional shipments available to link.
                </p>
              )}
            </div>
            <p className="text-[10px] text-gray-500">
              Each customer keeps their own Shipplix AWB and private shipment details. Linking shares only the airline cargo/MAWB reference.
            </p>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200">
        <div>
          {savedInfo && !confirmRemove && (
            <button
              id="btn-remove-flight-trigger"
              type="button"
              disabled={removing}
              onClick={() => setConfirmRemove(true)}
              className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove Airline Info</span>
            </button>
          )}

          {savedInfo && confirmRemove && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-red-700">
                Remove from shipment?
              </span>
              {otherLinkedAwbs.length > 0 && (
                <label className="flex items-center space-x-1 text-[10px] text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeAllLinked}
                    onChange={(e) => setRemoveAllLinked(e.target.checked)}
                    className="h-3 w-3 accent-red-600"
                  />
                  <span>All {otherLinkedAwbs.length + 1} linked AWBs</span>
                </label>
              )}
              <button
                id="btn-remove-flight-confirm"
                type="button"
                disabled={removing}
                onClick={handleConfirmRemove}
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center space-x-1"
              >
                {removing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span>Confirm Remove</span>
                )}
              </button>
              <button
                id="btn-remove-flight-cancel"
                type="button"
                onClick={() => {
                  setConfirmRemove(false);
                  setRemoveAllLinked(false);
                }}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <button
          id="btn-save-international-flight"
          type="button"
          disabled={saving}
          onClick={handleSaveClick}
          className="inline-flex items-center space-x-1.5 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black shadow-sm transition-colors"
        >
          {saving ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>
            {selectedAdditionalAwbs.length > 0
              ? `Save & Link (${selectedAdditionalAwbs.length + 1} AWBs)`
              : savedInfo
                ? updateAllLinked && otherLinkedAwbs.length > 0
                  ? `Update All ${otherLinkedAwbs.length + 1} Linked AWBs`
                  : `Update Airline Info (${getDisplayAirlineName(savedInfo)})`
                : "Save Airline Info"}
          </span>
        </button>
      </div>
    </div>
  );
}
