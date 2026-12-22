import React, { useState } from "react";
import { Check, Clock, AlertTriangle, Truck, Plane, ExternalLink, Copy, Calendar, FileText, MapPin } from "lucide-react";
import {
  INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
  LOCAL_DISTRIBUTION_MILESTONE_INDEX,
  MILESTONES,
  MilestoneHistoryEntry,
} from "../types.js";
import {
  formatHandoverDate,
  getCarrierTrackingUrl,
  getDisplayCarrierName,
  getRealMilestoneHistory,
  getThirdPartyTracking,
} from "../utils/thirdPartyCarrier.ts";
import {
  formatFlightDate,
  getAirlineTrackingUrl,
  getDisplayAirlineName,
  shouldShowInternationalFlightToCustomer,
} from "../utils/internationalFlight.ts";

interface TimelineProps {
  currentMilestoneIndex: number;
  milestoneHistory: MilestoneHistoryEntry[];
  isPaused?: boolean;
}

export default function Timeline({ currentMilestoneIndex, milestoneHistory, isPaused = false }: TimelineProps) {
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [copiedMawb, setCopiedMawb] = useState(false);

  const realMilestoneHistory = getRealMilestoneHistory(milestoneHistory);
  const thirdPartyTracking = getThirdPartyTracking(milestoneHistory);
  const carrierTrackingUrl = thirdPartyTracking ? getCarrierTrackingUrl(thirdPartyTracking) : null;

  const confirmedFlightInfo = shouldShowInternationalFlightToCustomer(
    currentMilestoneIndex,
    milestoneHistory
  );
  const airlineTrackingUrl = confirmedFlightInfo
    ? getAirlineTrackingUrl(confirmedFlightInfo)
    : null;

  const handleCopyTracking = (trackingNum: string) => {
    navigator.clipboard.writeText(trackingNum);
    setCopiedTracking(true);
    setTimeout(() => setCopiedTracking(false), 2000);
  };

  const handleCopyMawb = (mawb: string) => {
    navigator.clipboard.writeText(mawb);
    setCopiedMawb(true);
    setTimeout(() => setCopiedMawb(false), 2000);
  };

  // Format dates nicely
  const formatTimestamp = (isoString?: string) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    
    // Format options: 26 June 2026 at 10:42 AM
    const day = date.getDate();
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    
    let hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    
    return {
      dateStr: `${day} ${month} ${year}`,
      timeStr: `${hours}:${minutes} ${ampm}`
    };
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-6">
        <div>
          <h3 className="text-lg font-bold text-[#032B73]">Shipment Timeline</h3>
          <p className="text-xs text-gray-500">
            {isPaused ? "Tracking paused by administration" : "Real-time updates directly from flight hubs"}
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-mono bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-100">
          <Clock className="h-3.5 w-3.5" />
          <span>{realMilestoneHistory.length} of {MILESTONES.length} Milestones Completed</span>
        </div>
      </div>

      <div className="relative pl-6 sm:pl-8">
        {/* Continuous timeline connector line */}
        <div className="absolute left-[15px] sm:left-[19px] top-4 bottom-4 w-[3px] bg-gray-100 rounded-full" />
        
        {/* Colored active path connector line */}
        <div 
          className="absolute left-[15px] sm:left-[19px] top-4 w-[3px] bg-blue-600 rounded-full transition-all duration-700"
          style={{
            height: `calc(${(currentMilestoneIndex / (MILESTONES.length - 1)) * 100}% - 4px)`
          }}
        />

        {/* Milestone Steps */}
        <div className="space-y-6">
          {MILESTONES.map((milestone, idx) => {
            const isCompleted = idx <= currentMilestoneIndex;
            const isActive = idx === currentMilestoneIndex;
            const isPending = idx > currentMilestoneIndex;
            
            // Look up if we have a real history log for this milestone
            const historyEntry = realMilestoneHistory.find(h => h.milestoneIndex === idx);
            const timeInfo = historyEntry ? formatTimestamp(historyEntry.timestamp) : null;
            const description = historyEntry?.description || milestone.description;
            const showFlightCard =
              idx === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX && Boolean(confirmedFlightInfo);
            const showHandoverCard = idx === LOCAL_DISTRIBUTION_MILESTONE_INDEX && Boolean(thirdPartyTracking);

            return (
              <React.Fragment key={idx}>
                <div 
                  className={`relative flex flex-col sm:flex-row sm:items-start transition-all duration-300 ${
                    isActive ? "bg-blue-50/50 p-4 rounded-xl border border-blue-200/50 -mx-4 shadow-sm" : ""
                  } ${isPending ? "opacity-60" : ""}`}
                >
                  {/* Node Dot Icon */}
                  <div className="absolute -left-[28px] sm:-left-[32px] mt-1 z-10 flex items-center justify-center">
                    {isPaused && isActive ? (
                      <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-red-100 text-red-600 border-2 border-red-500 flex items-center justify-center shadow-md animate-pulse">
                        <AlertTriangle className="h-4.5 w-4.5" />
                      </div>
                    ) : isActive ? (
                      <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-blue-600 text-white border-4 border-blue-100 flex items-center justify-center shadow-md ring-4 ring-blue-500/20 animate-pulse">
                        <div className="h-2.5 w-2.5 rounded-full bg-white" />
                      </div>
                    ) : isCompleted ? (
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-blue-100 text-blue-700 border-2 border-blue-600 flex items-center justify-center shadow-sm">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-white text-gray-300 border-2 border-gray-200 flex items-center justify-center">
                        <span className="text-[10px] font-mono font-bold">{idx + 1}</span>
                      </div>
                    )}
                  </div>

                  {/* Milestone Details */}
                  <div className="flex-grow sm:pr-8">
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between">
                      <h4 className={`text-sm sm:text-base font-bold ${
                        isActive 
                          ? "text-blue-900" 
                          : isCompleted 
                            ? "text-gray-800" 
                            : "text-gray-400"
                      }`}>
                        {milestone.name}
                        {isActive && !isPaused && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 uppercase tracking-wider animate-pulse">
                            Active Stage
                          </span>
                        )}
                        {isActive && isPaused && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 uppercase tracking-wider animate-pulse">
                            On Hold
                          </span>
                        )}
                      </h4>
                    </div>
                    
                    <p className={`text-xs mt-1 leading-relaxed ${
                      isActive ? "text-gray-700" : isCompleted ? "text-gray-600" : "text-gray-400"
                    }`}>
                      {description}
                    </p>
                  </div>

                  {/* Timeline dates aligned right */}
                  <div className="mt-2 sm:mt-0 sm:text-right min-w-[120px] shrink-0 flex sm:flex-col items-center sm:items-end space-x-2 sm:space-x-0 font-mono text-xs">
                    {timeInfo ? (
                      <>
                        <span className="text-gray-900 font-bold">{timeInfo.dateStr}</span>
                        <span className="text-gray-500 sm:mt-0.5">{timeInfo.timeStr}</span>
                      </>
                    ) : (
                      <span className="text-gray-300 italic">Pending Stage</span>
                    )}
                  </div>
                </div>

                {/* International Flight Information (shown inside International Departure ONLY after confirmed departure) */}
                {showFlightCard && confirmedFlightInfo && (
                  <div
                    id="international-flight-info-card"
                    className="relative opacity-100"
                  >
                    <div className="absolute -left-[22px] sm:-left-[28px] top-4 z-10 flex items-center justify-center">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-[#032B73] text-[#FFD700] border-2 border-[#FFD700] flex items-center justify-center shadow-md">
                        <Plane className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                    </div>

                    <div className="ml-3 sm:ml-2 rounded-xl border-2 border-[#032B73] bg-slate-50 p-4 sm:p-5 shadow-md space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
                        <div className="flex items-center space-x-2">
                          <Plane className="h-4 w-4 text-[#032B73] shrink-0" />
                          <h5 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#032B73]">
                            INTERNATIONAL FLIGHT INFORMATION
                          </h5>
                        </div>
                        <span className="inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FFD700]/30 text-[#032B73] border border-[#FFD700]">
                          International Airline Partner
                        </span>
                      </div>

                      <p className="text-xs text-gray-700 leading-relaxed">
                        Your shipment has departed Nigeria and is currently being transported by our international airline partner.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-white rounded-lg p-3.5 border border-gray-200 text-xs">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                            Airline
                          </span>
                          <span
                            id="flight-card-airline"
                            className="font-bold text-[#032B73] text-sm mt-0.5 block break-words"
                          >
                            {getDisplayAirlineName(confirmedFlightInfo)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                            Master Air Waybill (MAWB)
                          </span>
                          <div className="flex items-center space-x-1.5 mt-0.5">
                            <span
                              id="flight-card-mawb"
                              className="font-mono font-black text-gray-900 text-xs sm:text-sm break-all"
                            >
                              {confirmedFlightInfo.mawbNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyMawb(confirmedFlightInfo.mawbNumber)}
                              title="Copy MAWB number"
                              className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-[#032B73] transition-colors shrink-0"
                            >
                              {copiedMawb ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {confirmedFlightInfo.flightNumber && (
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                              Flight Number
                            </span>
                            <span
                              id="flight-card-number"
                              className="font-mono font-bold text-gray-900 text-xs sm:text-sm mt-0.5 block"
                            >
                              {confirmedFlightInfo.flightNumber}
                            </span>
                          </div>
                        )}

                        {confirmedFlightInfo.originAirport && (
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                              Origin
                            </span>
                            <span
                              id="flight-card-origin"
                              className="font-semibold text-gray-900 text-xs sm:text-sm mt-0.5 flex items-center space-x-1"
                            >
                              <MapPin className="h-3.5 w-3.5 text-[#032B73] shrink-0" />
                              <span>{confirmedFlightInfo.originAirport}</span>
                            </span>
                          </div>
                        )}

                        {confirmedFlightInfo.destinationAirport && (
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                              Destination
                            </span>
                            <span
                              id="flight-card-destination"
                              className="font-semibold text-gray-900 text-xs sm:text-sm mt-0.5 flex items-center space-x-1"
                            >
                              <MapPin className="h-3.5 w-3.5 text-[#032B73] shrink-0" />
                              <span>{confirmedFlightInfo.destinationAirport}</span>
                            </span>
                          </div>
                        )}

                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 font-bold block">
                            Departure Date
                          </span>
                          <span
                            id="flight-card-departure-date"
                            className="font-semibold text-gray-900 text-xs sm:text-sm mt-0.5 flex items-center space-x-1"
                          >
                            <Calendar className="h-3.5 w-3.5 text-[#032B73] shrink-0" />
                            <span>{formatFlightDate(confirmedFlightInfo.actualDepartureDate)}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                        {airlineTrackingUrl ? (
                          <a
                            id="btn-view-airline-cargo-tracking"
                            href={airlineTrackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center space-x-2 bg-[#032B73] hover:bg-blue-900 text-[#FFD700] font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg shadow-md transition-all"
                          >
                            <span>VIEW AIRLINE CARGO TRACKING</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <button
                            id="btn-copy-mawb"
                            type="button"
                            onClick={() => handleCopyMawb(confirmedFlightInfo.mawbNumber)}
                            className="inline-flex items-center justify-center space-x-2 bg-[#032B73] hover:bg-blue-900 text-[#FFD700] font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg shadow-md transition-all"
                          >
                            {copiedMawb ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>MAWB COPIED</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>COPY MAWB NUMBER</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Third-Party Carrier Handover (appears after Local Distribution Processing, before Delivery Scheduling) */}
                {showHandoverCard && thirdPartyTracking && (
                  <div
                    id="third-party-carrier-handover-card"
                    className="relative opacity-100"
                  >
                    {/* Handover connector node */}
                    <div className="absolute -left-[22px] sm:-left-[28px] top-4 z-10 flex items-center justify-center">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-[#FFD700] text-[#032B73] border-2 border-[#032B73] flex items-center justify-center shadow-md">
                        <Truck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                    </div>

                    <div className="ml-3 sm:ml-2 rounded-xl border-2 border-[#FFD700] bg-gradient-to-br from-[#032B73] to-[#043e9e] text-white p-4 sm:p-5 shadow-md space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/15 pb-3">
                        <div className="flex items-center space-x-2">
                          <Truck className="h-4 w-4 text-[#FFD700] shrink-0" />
                          <h5 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#FFD700]">
                            THIRD-PARTY CARRIER HANDOVER
                          </h5>
                        </div>
                        <span className="inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15 text-white border border-white/20">
                          Domestic Delivery Partner
                        </span>
                      </div>

                      <p className="text-xs text-blue-100 leading-relaxed">
                        Your package has been processed at our distribution center and successfully handed over to our domestic delivery partner for final transportation.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white/10 rounded-lg p-3.5 border border-white/15 text-xs">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#FFD700] font-bold block">
                            Carrier
                          </span>
                          <span
                            id="handover-carrier-name"
                            className="font-bold text-white text-sm mt-0.5 block break-words"
                          >
                            {getDisplayCarrierName(thirdPartyTracking)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#FFD700] font-bold block">
                            Tracking Number
                          </span>
                          <div className="flex items-center space-x-1.5 mt-0.5">
                            <span
                              id="handover-tracking-number"
                              className="font-mono font-bold text-white text-xs sm:text-sm break-all"
                            >
                              {thirdPartyTracking.trackingNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyTracking(thirdPartyTracking.trackingNumber)}
                              title="Copy carrier tracking number"
                              className="p-1 rounded hover:bg-white/20 text-blue-100 hover:text-white transition-colors shrink-0"
                            >
                              {copiedTracking ? (
                                <Check className="h-3.5 w-3.5 text-[#FFD700]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#FFD700] font-bold block">
                            Handover Date
                          </span>
                          <span
                            id="handover-date"
                            className="font-semibold text-white text-xs sm:text-sm mt-0.5 flex items-center space-x-1"
                          >
                            <Calendar className="h-3.5 w-3.5 text-blue-200 shrink-0" />
                            <span>{formatHandoverDate(thirdPartyTracking.handoverDate)}</span>
                          </span>
                        </div>
                      </div>

                      {thirdPartyTracking.handoverNote && (
                        <div className="flex items-start space-x-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-blue-100">
                          <FileText className="h-3.5 w-3.5 text-[#FFD700] shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            <strong className="text-white">Note:</strong> {thirdPartyTracking.handoverNote}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                        {carrierTrackingUrl ? (
                          <a
                            id="btn-track-third-party"
                            href={carrierTrackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center space-x-2 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg shadow-md transition-all"
                          >
                            <span>TRACK YOUR PACKAGE</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <button
                            id="btn-copy-third-party"
                            type="button"
                            onClick={() => handleCopyTracking(thirdPartyTracking.trackingNumber)}
                            className="inline-flex items-center justify-center space-x-2 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg shadow-md transition-all"
                          >
                            {copiedTracking ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>TRACKING NUMBER COPIED</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>COPY TRACKING NUMBER</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
