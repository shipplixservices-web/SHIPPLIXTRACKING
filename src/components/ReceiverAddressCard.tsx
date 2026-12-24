import React, { useEffect, useState } from "react";
import {
  MapPin,
  Edit2,
  Trash2,
  Save,
  RefreshCw,
  AlertCircle,
  X,
  Copy,
  Check,
  User,
  Phone,
} from "lucide-react";
import { ReceiverAddressInfo } from "../types.js";
import {
  ReceiverAddressFormState,
  formatReceiverAddressForCopy,
  receiverAddressToForm,
  validateReceiverAddressForm,
} from "../utils/receiverAddress.ts";
import ReceiverAddressFields from "./ReceiverAddressFields.tsx";

interface ReceiverAddressCardProps {
  trackingNumber: string;
  receiverName: string;
  phoneNumber: string;
  destinationCountry: string;
  savedAddress: ReceiverAddressInfo | null;
  saving: boolean;
  removing: boolean;
  onSave: (payload: {
    receiverName: string;
    phoneNumber: string;
    address: ReceiverAddressInfo;
  }) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
}

export default function ReceiverAddressCard({
  trackingNumber,
  receiverName,
  phoneNumber,
  destinationCountry,
  savedAddress,
  saving,
  removing,
  onSave,
  onRemove,
}: ReceiverAddressCardProps) {
  const [isEditing, setIsEditing] = useState(!savedAddress);
  const [nameInput, setNameInput] = useState(receiverName || "");
  const [phoneInput, setPhoneInput] = useState(phoneNumber || "");
  const [form, setForm] = useState<ReceiverAddressFormState>(() =>
    receiverAddressToForm(savedAddress, destinationCountry || "United States")
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setNameInput(receiverName || "");
    setPhoneInput(phoneNumber || "");
    setForm(
      receiverAddressToForm(savedAddress, destinationCountry || "United States")
    );
    setIsEditing(!savedAddress);
    setValidationError(null);
    setConfirmRemove(false);
  }, [
    trackingNumber,
    receiverName,
    phoneNumber,
    destinationCountry,
    savedAddress?.updatedAt,
    Boolean(savedAddress),
  ]);

  const handleSaveClick = async () => {
    setValidationError(null);
    const result = validateReceiverAddressForm(form, {
      requireAddress: true,
      requireReceiverName: true,
      receiverName: nameInput,
    });
    if (!result.valid || !result.data) {
      setValidationError(
        result.error || "Please complete all required delivery address fields."
      );
      return;
    }

    const ok = await onSave({
      receiverName: nameInput.trim(),
      phoneNumber: phoneInput.trim(),
      address: result.data,
    });
    if (ok) {
      setIsEditing(false);
    }
  };

  const handleRemoveConfirm = async () => {
    const ok = await onRemove();
    if (ok) {
      setConfirmRemove(false);
      setIsEditing(true);
    }
  };

  const handleCancelEdit = () => {
    setNameInput(receiverName || "");
    setPhoneInput(phoneNumber || "");
    setForm(
      receiverAddressToForm(savedAddress, destinationCountry || "United States")
    );
    setValidationError(null);
    setIsEditing(false);
  };

  const handleCopyAddress = () => {
    if (!savedAddress) return;
    navigator.clipboard.writeText(
      formatReceiverAddressForCopy(receiverName, phoneNumber, savedAddress)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="admin-receiver-address-card"
      className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-start sm:items-center space-x-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
              Complete Delivery Address
            </h4>
            <p className="text-[11px] text-gray-500">
              Private receiver delivery info under AWB{" "}
              <span className="font-mono font-bold text-[#032B73]">
                {trackingNumber}
              </span>{" "}
              (ready for domestic labels; hidden from customers).
            </p>
          </div>
        </div>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider w-fit">
          Admin Only
        </span>
      </div>

      {/* VIEW MODE: Organized Receiver Delivery Information Summary */}
      {savedAddress && !isEditing && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
            <span className="text-[11px] font-mono font-black uppercase tracking-wider text-[#032B73]">
              RECEIVER DELIVERY INFORMATION
            </span>
            {savedAddress.updatedAt && (
              <span className="text-[10px] font-mono text-gray-400">
                Updated {new Date(savedAddress.updatedAt).toLocaleDateString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm">
            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Receiver:</span>
              <span id="addr-view-receiver" className="font-bold text-gray-900 break-words text-right sm:text-left">
                {receiverName || "—"}
              </span>
            </p>

            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Phone:</span>
              <span id="addr-view-phone" className="font-mono font-bold text-gray-900 break-words text-right sm:text-left">
                {phoneNumber || "Not provided"}
              </span>
            </p>

            {savedAddress.email && (
              <p className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2">
                <span className="text-gray-500 font-semibold shrink-0">Email:</span>
                <span id="addr-view-email" className="text-gray-900 break-all text-right sm:text-left">
                  {savedAddress.email}
                </span>
              </p>
            )}

            <p className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2">
              <span className="text-gray-500 font-semibold shrink-0">Street Address:</span>
              <span id="addr-view-street" className="font-bold text-gray-900 break-words text-right sm:text-left">
                {savedAddress.streetAddress}
              </span>
            </p>

            {savedAddress.apartmentSuite && (
              <p className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2">
                <span className="text-gray-500 font-semibold shrink-0">Apartment / Suite:</span>
                <span id="addr-view-apt" className="font-semibold text-gray-900 break-words text-right sm:text-left">
                  {savedAddress.apartmentSuite}
                </span>
              </p>
            )}

            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">City:</span>
              <span id="addr-view-city" className="font-semibold text-gray-900 text-right sm:text-left">
                {savedAddress.city}
              </span>
            </p>

            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">State:</span>
              <span id="addr-view-state" className="font-semibold text-gray-900 text-right sm:text-left">
                {savedAddress.state}
              </span>
            </p>

            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">ZIP / Postal Code:</span>
              <span id="addr-view-zip" className="font-mono font-bold text-[#032B73] text-right sm:text-left">
                {savedAddress.postalCode}
              </span>
            </p>

            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Country:</span>
              <span id="addr-view-country" className="font-semibold text-gray-900 text-right sm:text-left">
                {savedAddress.country}
              </span>
            </p>

            {savedAddress.additionalInfo && (
              <p className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2 pt-1 border-t border-gray-50">
                <span className="text-gray-500 font-semibold shrink-0">Additional Info:</span>
                <span id="addr-view-additional" className="text-gray-700 break-words text-right sm:text-left">
                  {savedAddress.additionalInfo}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
            <div>
              {!confirmRemove ? (
                <button
                  id="btn-remove-addr-trigger"
                  type="button"
                  disabled={removing}
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Address</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-semibold text-red-700">
                    Clear saved address?
                  </span>
                  <button
                    id="btn-remove-addr-confirm"
                    type="button"
                    disabled={removing}
                    onClick={handleRemoveConfirm}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1"
                  >
                    {removing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span>Confirm</span>
                    )}
                  </button>
                  <button
                    id="btn-remove-addr-cancel"
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-copy-receiver-address"
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex items-center space-x-1 bg-slate-100 hover:bg-slate-200 text-gray-800 border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Address</span>
                  </>
                )}
              </button>

              <button
                id="btn-edit-receiver-address"
                type="button"
                onClick={() => {
                  setNameInput(receiverName || "");
                  setPhoneInput(phoneNumber || "");
                  setForm(
                    receiverAddressToForm(
                      savedAddress,
                      destinationCountry || "United States"
                    )
                  );
                  setValidationError(null);
                  setIsEditing(true);
                }}
                className="inline-flex items-center space-x-1.5 bg-[#032B73] hover:bg-blue-900 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Address</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT / ENTRY MODE */}
      {isEditing && (
        <div className="space-y-4">
          {validationError && (
            <div
              id="receiver-address-error"
              className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-xs text-red-700 flex items-center space-x-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Receiver Identity & Phone (updates existing shipment fields directly) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-gray-200">
            <div className="space-y-1">
              <label
                htmlFor="addr-receiver-name"
                className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
              >
                <User className="h-3 w-3 text-[#032B73]" />
                <span>
                  Receiver Full Name <span className="text-red-500">*</span>
                </span>
              </label>
              <input
                id="addr-receiver-name"
                type="text"
                placeholder="e.g. John Smith"
                value={nameInput}
                onChange={(e) => {
                  setValidationError(null);
                  setNameInput(e.target.value);
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="addr-receiver-phone"
                className="text-[10px] font-mono font-bold text-gray-600 uppercase flex items-center space-x-1"
              >
                <Phone className="h-3 w-3 text-[#032B73]" />
                <span>Receiver Phone Number</span>
              </label>
              <input
                id="addr-receiver-phone"
                type="text"
                placeholder="e.g. +1 302 555 0199"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>
          </div>

          <ReceiverAddressFields
            idPrefix="card-addr"
            value={form}
            onChange={(next) => {
              setValidationError(null);
              setForm(next);
            }}
          />

          <p className="text-[10px] text-gray-400">
            Stored as separate structured fields (Street, Apt/Suite, City, State, ZIP/Postal Code, Country) for future FedEx, UPS, and USPS label preparation. Never shown on the public tracking page.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200">
            {savedAddress && (
              <button
                id="btn-cancel-addr-edit"
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center space-x-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}

            <button
              id="btn-save-receiver-address"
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
              <span>{savedAddress ? "Update Address" : "Save Delivery Address"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
