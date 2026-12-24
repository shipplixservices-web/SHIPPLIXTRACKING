import React from "react";
import {
  COMMON_COUNTRIES,
  ReceiverAddressFormState,
  US_STATES,
  isUnitedStatesCountry,
} from "../utils/receiverAddress.ts";

interface ReceiverAddressFieldsProps {
  idPrefix: string;
  value: ReceiverAddressFormState;
  onChange: (next: ReceiverAddressFormState) => void;
  disabled?: boolean;
}

export default function ReceiverAddressFields({
  idPrefix,
  value,
  onChange,
  disabled = false,
}: ReceiverAddressFieldsProps) {
  const isUS = isUnitedStatesCountry(value.country);
  const statesListId = `${idPrefix}-states-list`;
  const countriesListId = `${idPrefix}-countries-list`;

  const update = (field: keyof ReceiverAddressFormState, val: string) => {
    onChange({ ...value, [field]: val });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* Street Address */}
      <div className="space-y-1 sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-street`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Street Address / House Number <span className="text-red-500">*</span>
        </label>
        <input
          id={`${idPrefix}-street`}
          type="text"
          disabled={disabled}
          placeholder="e.g. 123 Main Street"
          value={value.streetAddress}
          onChange={(e) => update("streetAddress", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Apartment / Suite / Unit (optional) */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-apt`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Apartment / Suite / Unit (Optional)
        </label>
        <input
          id={`${idPrefix}-apt`}
          type="text"
          disabled={disabled}
          placeholder="e.g. Apt 4B, Suite 200"
          value={value.apartmentSuite}
          onChange={(e) => update("apartmentSuite", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Additional Address Info (optional) */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-additional`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Additional Address Info (Optional)
        </label>
        <input
          id={`${idPrefix}-additional`}
          type="text"
          disabled={disabled}
          placeholder="Gate code, landmark, building..."
          value={value.additionalInfo}
          onChange={(e) => update("additionalInfo", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* City */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-city`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          City <span className="text-red-500">*</span>
        </label>
        <input
          id={`${idPrefix}-city`}
          type="text"
          disabled={disabled}
          placeholder={isUS ? "e.g. Seaford" : "e.g. London, Toronto"}
          value={value.city}
          onChange={(e) => update("city", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* State / Province */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-state`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          {isUS ? "State" : "State / Province / Region"}{" "}
          <span className="text-red-500">*</span>
        </label>
        <input
          id={`${idPrefix}-state`}
          type="text"
          list={isUS ? statesListId : undefined}
          disabled={disabled}
          placeholder={isUS ? "e.g. Delaware" : "e.g. Ontario, Greater London"}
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

      {/* ZIP / Postal Code */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-zip`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          {isUS ? "ZIP Code" : "ZIP / Postal Code"}{" "}
          <span className="text-red-500">*</span>
        </label>
        <input
          id={`${idPrefix}-zip`}
          type="text"
          disabled={disabled}
          placeholder={isUS ? "e.g. 19973 or 19973-1234" : "e.g. SW1A 1AA, M5V 2T6"}
          value={value.postalCode}
          onChange={(e) => update("postalCode", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>

      {/* Country */}
      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-country`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Country <span className="text-red-500">*</span>
        </label>
        <input
          id={`${idPrefix}-country`}
          type="text"
          list={countriesListId}
          disabled={disabled}
          placeholder="e.g. United States"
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

      {/* Receiver Email (optional) */}
      <div className="space-y-1 sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-email`}
          className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
        >
          Receiver Email Address (Optional)
        </label>
        <input
          id={`${idPrefix}-email`}
          type="email"
          disabled={disabled}
          placeholder="e.g. receiver@example.com"
          value={value.email || ""}
          onChange={(e) => update("email", e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
        />
      </div>
    </div>
  );
}
