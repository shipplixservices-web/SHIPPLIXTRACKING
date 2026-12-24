import React, { useEffect, useState } from "react";
import { UserCheck, Edit2, Trash2, Save, RefreshCw, AlertCircle, X } from "lucide-react";
import { SenderDetailsInfo } from "../types.js";
import {
  SenderDetailsFormState,
  formatSenderAddressSingleLine,
  senderDetailsToForm,
  validateSenderDetailsForm,
} from "../utils/senderDetails.ts";
import SenderDetailsFields from "./SenderDetailsFields.tsx";

interface SenderDetailsCardProps {
  trackingNumber: string;
  senderName: string;
  originCountry: string;
  savedDetails: SenderDetailsInfo | null;
  saving: boolean;
  removing: boolean;
  onSave: (details: SenderDetailsInfo) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
}

export default function SenderDetailsCard({
  trackingNumber,
  senderName,
  originCountry,
  savedDetails,
  saving,
  removing,
  onSave,
  onRemove,
}: SenderDetailsCardProps) {
  const [isEditing, setIsEditing] = useState(!savedDetails);
  const [form, setForm] = useState<SenderDetailsFormState>(() =>
    senderDetailsToForm(savedDetails, originCountry || "Nigeria")
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setForm(senderDetailsToForm(savedDetails, originCountry || "Nigeria"));
    setIsEditing(!savedDetails);
    setValidationError(null);
    setConfirmRemove(false);
  }, [trackingNumber, originCountry, savedDetails?.updatedAt, Boolean(savedDetails)]);

  const handleSave = async () => {
    setValidationError(null);
    const result = validateSenderDetailsForm(form);
    if (!result.valid) {
      setValidationError(result.error || "Please check sender details.");
      return;
    }
    if (result.isEmpty || !result.data) {
      setValidationError("Enter at least one sender contact or address field before saving.");
      return;
    }
    const ok = await onSave(result.data);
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

  const addressLine = formatSenderAddressSingleLine(savedDetails);

  return (
    <div
      id="admin-sender-details-card"
      className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-start sm:items-center space-x-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
              Sender Contact &amp; Address Details
            </h4>
            <p className="text-[11px] text-gray-500">
              Complete sender info for shipping labels, documents, and manifests under{" "}
              <span className="font-mono font-bold text-[#032B73]">{trackingNumber}</span>{" "}
              (hidden from customers).
            </p>
          </div>
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider w-fit">
          Admin Only
        </span>
      </div>

      {savedDetails && !isEditing && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm">
            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Sender:</span>
              <span className="font-bold text-gray-900">{senderName || "—"}</span>
            </p>
            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Phone:</span>
              <span className="font-mono font-bold text-gray-900">
                {savedDetails.phoneNumber || "Not recorded"}
              </span>
            </p>
            <p className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-gray-500 font-semibold shrink-0">Email:</span>
              <span className="text-gray-900 break-all">
                {savedDetails.email || "Not recorded"}
              </span>
            </p>
            <p className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2">
              <span className="text-gray-500 font-semibold shrink-0">Address:</span>
              <span className="text-gray-900">{addressLine || "Not recorded"}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
            <div>
              {!confirmRemove ? (
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Details</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-semibold text-red-700">Clear sender details?</span>
                  <button
                    type="button"
                    disabled={removing}
                    onClick={handleRemoveConfirm}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setForm(senderDetailsToForm(savedDetails, originCountry || "Nigeria"));
                setValidationError(null);
                setIsEditing(true);
              }}
              className="inline-flex items-center space-x-1.5 bg-[#032B73] hover:bg-blue-900 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Sender Details</span>
            </button>
          </div>
        </div>
      )}

      {isEditing && (
        <div className="space-y-3">
          {validationError && (
            <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-xs text-red-700 flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          <SenderDetailsFields
            idPrefix="card"
            value={form}
            onChange={(next) => {
              setValidationError(null);
              setForm(next);
            }}
          />

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200">
            {savedDetails && (
              <button
                type="button"
                onClick={() => {
                  setForm(senderDetailsToForm(savedDetails, originCountry || "Nigeria"));
                  setValidationError(null);
                  setIsEditing(false);
                }}
                className="inline-flex items-center space-x-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-xs font-bold"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
            <button
              id="btn-save-sender-details"
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center space-x-1.5 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black shadow-sm"
            >
              {saving ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{savedDetails ? "Update Sender Details" : "Save Sender Details"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
