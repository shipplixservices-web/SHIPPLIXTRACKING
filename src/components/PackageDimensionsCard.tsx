import React, { useEffect, useState } from "react";
import { Package, Ruler, Scale, Save, Edit2, Trash2, RefreshCw, AlertCircle, X } from "lucide-react";
import { PackageDimensionsInfo } from "../types.js";
import {
  PackageDimensionsFormState,
  formatMeasurement,
  packageDimensionsToForm,
  validatePackageDimensionsForm,
} from "../utils/packageDimensions.ts";

interface PackageDimensionsCardProps {
  trackingNumber: string;
  savedInfo: PackageDimensionsInfo | null;
  saving: boolean;
  removing: boolean;
  onSave: (info: PackageDimensionsInfo) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
}

export default function PackageDimensionsCard({
  trackingNumber,
  savedInfo,
  saving,
  removing,
  onSave,
  onRemove,
}: PackageDimensionsCardProps) {
  const [isEditing, setIsEditing] = useState(!savedInfo);
  const [form, setForm] = useState<PackageDimensionsFormState>(() =>
    packageDimensionsToForm(savedInfo)
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Sync form state when switching shipments or after saving/removing
  useEffect(() => {
    setForm(packageDimensionsToForm(savedInfo));
    setIsEditing(!savedInfo);
    setValidationError(null);
    setConfirmRemove(false);
  }, [trackingNumber, savedInfo?.updatedAt, Boolean(savedInfo)]);

  const handleSaveClick = async () => {
    setValidationError(null);
    const result = validatePackageDimensionsForm(form);
    if (!result.valid) {
      setValidationError(result.error || "Please enter valid positive numbers.");
      return;
    }
    if (result.isEmpty || !result.data) {
      setValidationError("Enter at least one measurement or actual weight before saving.");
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

  const handleCancelEdit = () => {
    setForm(packageDimensionsToForm(savedInfo));
    setValidationError(null);
    setIsEditing(false);
  };

  return (
    <div
      id="admin-package-dimensions-card"
      className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-center space-x-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
            <Ruler className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
              PACKAGE DIMENSIONS &amp; WEIGHT
            </h4>
            <p className="text-[11px] text-gray-500">
              Internal USA box measurements for{" "}
              <span className="font-mono font-bold text-[#032B73]">{trackingNumber}</span>{" "}
              (hidden from customer tracking page).
            </p>
          </div>
        </div>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider w-fit">
          Admin Only
        </span>
      </div>

      {/* View Mode: Clearly Organized Saved Summary */}
      {savedInfo && !isEditing && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <span className="text-[11px] font-mono font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
              <Package className="h-3.5 w-3.5" />
              <span>PACKAGE INFORMATION</span>
            </span>
            {savedInfo.updatedAt && (
              <span className="text-[10px] font-mono text-gray-400">
                Saved {new Date(savedInfo.updatedAt).toLocaleDateString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="space-y-1.5">
              <p className="flex justify-between sm:justify-start sm:gap-2 border-b sm:border-b-0 border-gray-50 pb-1 sm:pb-0">
                <span className="text-gray-500 font-semibold">Length:</span>
                <span id="pkg-info-length" className="font-mono font-bold text-gray-900">
                  {savedInfo.lengthIn ? `${formatMeasurement(savedInfo.lengthIn)} in` : "Not recorded"}
                </span>
              </p>
              <p className="flex justify-between sm:justify-start sm:gap-2 border-b sm:border-b-0 border-gray-50 pb-1 sm:pb-0">
                <span className="text-gray-500 font-semibold">Width:</span>
                <span id="pkg-info-width" className="font-mono font-bold text-gray-900">
                  {savedInfo.widthIn ? `${formatMeasurement(savedInfo.widthIn)} in` : "Not recorded"}
                </span>
              </p>
              <p className="flex justify-between sm:justify-start sm:gap-2">
                <span className="text-gray-500 font-semibold">Height:</span>
                <span id="pkg-info-height" className="font-mono font-bold text-gray-900">
                  {savedInfo.heightIn ? `${formatMeasurement(savedInfo.heightIn)} in` : "Not recorded"}
                </span>
              </p>
            </div>

            <div className="flex items-center sm:justify-end">
              <div className="bg-[#FFD700]/20 border border-[#FFD700] rounded-lg px-4 py-2.5 w-full sm:w-auto flex items-center space-x-2.5">
                <Scale className="h-4 w-4 text-[#032B73] shrink-0" />
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-[#032B73] block leading-none">
                    Actual Weight
                  </span>
                  <span
                    id="pkg-info-weight"
                    className="font-mono font-black text-base text-[#032B73] block mt-0.5"
                  >
                    {savedInfo.actualWeightLbs
                      ? `${formatMeasurement(savedInfo.actualWeightLbs)} lbs`
                      : "Not recorded"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
            <div>
              {!confirmRemove ? (
                <button
                  id="btn-remove-pkg-trigger"
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  disabled={removing}
                  className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Measurements</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-semibold text-red-700">
                    Remove saved box info?
                  </span>
                  <button
                    id="btn-remove-pkg-confirm"
                    type="button"
                    disabled={removing}
                    onClick={handleRemoveConfirm}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center space-x-1"
                  >
                    {removing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span>Confirm</span>
                    )}
                  </button>
                  <button
                    id="btn-remove-pkg-cancel"
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <button
              id="btn-edit-pkg-dimensions"
              type="button"
              onClick={() => {
                setForm(packageDimensionsToForm(savedInfo));
                setValidationError(null);
                setIsEditing(true);
              }}
              className="inline-flex items-center space-x-1.5 bg-[#032B73] hover:bg-blue-900 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Measurements</span>
            </button>
          </div>
        </div>
      )}

      {/* Edit / Entry Mode */}
      {isEditing && (
        <div className="space-y-4">
          {validationError && (
            <div
              id="pkg-dimensions-error"
              className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-xs text-red-700 flex items-center space-x-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Box Dimensions */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider block">
              Box Dimensions (Inches)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="pkg-length-input"
                  className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                >
                  Length (inches)
                </label>
                <input
                  id="pkg-length-input"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="e.g. 24"
                  value={form.lengthIn}
                  onChange={(e) => {
                    setValidationError(null);
                    setForm({ ...form, lengthIn: e.target.value });
                  }}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pkg-width-input"
                  className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                >
                  Width (inches)
                </label>
                <input
                  id="pkg-width-input"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="e.g. 16"
                  value={form.widthIn}
                  onChange={(e) => {
                    setValidationError(null);
                    setForm({ ...form, widthIn: e.target.value });
                  }}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pkg-height-input"
                  className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                >
                  Height (inches)
                </label>
                <input
                  id="pkg-height-input"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="e.g. 15"
                  value={form.heightIn}
                  onChange={(e) => {
                    setValidationError(null);
                    setForm({ ...form, heightIn: e.target.value });
                  }}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                />
              </div>
            </div>
          </div>

          {/* Package Weight */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider block">
              Package Weight (Pounds)
            </span>
            <div className="max-w-xs space-y-1">
              <label
                htmlFor="pkg-weight-input"
                className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
              >
                Actual Weight (lbs)
              </label>
              <input
                id="pkg-weight-input"
                type="number"
                step="any"
                min="0.01"
                placeholder="e.g. 21"
                value={form.actualWeightLbs}
                onChange={(e) => {
                  setValidationError(null);
                  setForm({ ...form, actualWeightLbs: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
              <p className="text-[10px] text-gray-400">
                Does not overwrite the original international shipment weight (KG).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200">
            {savedInfo && (
              <button
                id="btn-cancel-pkg-edit"
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center space-x-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}

            <button
              id="btn-save-pkg-dimensions"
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
              <span>{savedInfo ? "Update Package Info" : "Save Package Info"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
