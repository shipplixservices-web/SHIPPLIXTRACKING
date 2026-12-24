import React from "react";
import { COMMON_COUNTRIES, US_STATES, isUnitedStatesCountry } from "../utils/receiverAddress.ts";
import { SenderDetailsFormState } from "../utils/senderDetails.ts";

interface SenderDetailsFieldsProps {
  idPrefix: string;
  value: SenderDetailsFormState;
  onChange: (next: SenderDetailsFormState) => void;
  disabled?: boolean;
}

export default function SenderDetailsFields({
  idPrefix,
  value,
  onChange,
  disabled = false,
}: SenderDetailsFieldsProps) {
  const isUS = isUnitedStatesCountry(value.country);
  const countriesListId = `${idPrefix}-sender-countries-list`;
  const statesListId = `${idPrefix}-sender-states-list`;

  const update = (field: keyof SenderDetailsFormState, val: string) => {
    onChange({ ...value, [field]: val });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* Sender Phone */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-phone`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Sender Phone Number (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-phone`}
          type="text"
          disabled={disabled}
          placeholder="e.g. +234 916 827 3513"
          value={value.phoneNumber}
          onChange={(e) => update("phoneNumber", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Sender Email */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-email`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Sender Email Address (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-email`}
          type="email"
          disabled={disabled}
          placeholder="e.g. sender@example.com"
          value={value.email}
          onChange={(e) => update("email", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Street Address */}
      <div className="space-y-1 sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-sender-street`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Sender Street Address (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-street`}
          type="text"
          disabled={disabled}
          placeholder="e.g. 14 Airport Road, Ikeja"
          value={value.streetAddress}
          onChange={(e) => update("streetAddress", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Apt / Suite */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-apt`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Apartment / Suite / Floor (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-apt`}
          type="text"
          disabled={disabled}
          placeholder="e.g. Suite 3, Warehouse B"
          value={value.apartmentSuite}
          onChange={(e) => update("apartmentSuite", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* City */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-city`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          City (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-city`}
          type="text"
          disabled={disabled}
          placeholder="e.g. Lagos, Abuja"
          value={value.city}
          onChange={(e) => update("city", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* State */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-state`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          State / Province (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-state`}
          type="text"
          list={isUS ? statesListId : undefined}
          disabled={disabled}
          placeholder="e.g. Lagos State"
          value={value.state}
          onChange={(e) => update("state", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
        {isUS && (
          <datalist id={statesListId}>
            {US_STATES.map((st) => (
              <option key={st} value={st} />
            ))}
          </datalist>
        )}
      </div>

      {/* Postal Code */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-sender-zip`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Postal / ZIP Code (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-zip`}
          type="text"
          disabled={disabled}
          placeholder="e.g. 100271"
          value={value.postalCode}
          onChange={(e) => update("postalCode", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Country */}
      <div className="space-y-1 sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-sender-country`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Country (Optional)
        </label>
        <input
          id={`${idPrefix}-sender-country`}
          type="text"
          list={countriesListId}
          disabled={disabled}
          placeholder="e.g. Nigeria"
          value={value.country}
          onChange={(e) => update("country", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
        <datalist id={countriesListId}>
          {COMMON_COUNTRIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
