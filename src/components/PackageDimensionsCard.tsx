import React, { useEffect, useMemo, useState } from "react";
import {
  Package,
  Ruler,
  Scale,
  Save,
  Edit2,
  Trash2,
  RefreshCw,
  AlertCircle,
  X,
  Plus,
  Info,
} from "lucide-react";
import { ShipmentPackageItem } from "../types.js";
import {
  PackageDimensionsFormState,
  US_DIM_DIVISOR,
  calculateChargeableWeightForPackage,
  calculateDimWeightForPackage,
  calculateDimWeightFromForm,
  calculateDraftFormsSummary,
  calculatePackagesSummary,
  createEmptyPackageForm,
  formatMeasurement,
  packageDimensionsToForm,
  packagesToFormList,
  renumberPackages,
  validatePackageFormList,
  validateSinglePackageForm,
} from "../utils/packageDimensions.ts";

interface PackageDimensionsCardProps {
  trackingNumber: string;
  savedPackages: ShipmentPackageItem[];
  saving: boolean;
  removing: boolean;
  onSavePackages: (packages: ShipmentPackageItem[]) => Promise<boolean>;
  onRemoveAll: () => Promise<boolean>;
}

type CardMode = "view" | "edit-all" | "add-new" | "edit-one";

export default function PackageDimensionsCard({
  trackingNumber,
  savedPackages,
  saving,
  removing,
  onSavePackages,
  onRemoveAll,
}: PackageDimensionsCardProps) {
  const [mode, setMode] = useState<CardMode>(
    savedPackages.length > 0 ? "view" : "edit-all"
  );
  const [draftForms, setDraftForms] = useState<PackageDimensionsFormState[]>(() =>
    savedPackages.length > 0
      ? packagesToFormList(savedPackages)
      : [createEmptyPackageForm()]
  );
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [singleForm, setSingleForm] = useState<PackageDimensionsFormState>(() =>
    createEmptyPackageForm()
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);
  const [confirmRemoveAll, setConfirmRemoveAll] = useState(false);

  const savedSignature = savedPackages
    .map(
      (p) =>
        `${p.id}:${p.packageNumber}:${p.description ?? ""}:${p.lengthIn ?? ""}:${p.widthIn ?? ""}:${p.heightIn ?? ""}:${p.dimensionUnit ?? "in"}:${p.actualWeightLbs ?? ""}:${p.weightUnit ?? "lbs"}:${p.updatedAt ?? ""}`
    )
    .join("|");

  // Sync state when switching shipments or after saving/removing
  useEffect(() => {
    setMode(savedPackages.length > 0 ? "view" : "edit-all");
    setDraftForms(
      savedPackages.length > 0
        ? packagesToFormList(savedPackages)
        : [createEmptyPackageForm()]
    );
    setEditingPkgId(null);
    setValidationError(null);
    setConfirmDeletePkgId(null);
    setConfirmRemoveAll(false);
  }, [trackingNumber, savedSignature]);

  const savedSummary = useMemo(
    () => calculatePackagesSummary(savedPackages),
    [savedPackages]
  );

  const draftSummary = useMemo(() => {
    if (mode === "edit-all") return calculateDraftFormsSummary(draftForms);
    if (mode === "add-new") {
      const existingForms = packagesToFormList(savedPackages);
      return calculateDraftFormsSummary([...existingForms, ...draftForms]);
    }
    return savedSummary;
  }, [mode, draftForms, savedPackages, savedSummary]);

  const handleOpenAddNew = () => {
    setDraftForms([createEmptyPackageForm()]);
    setValidationError(null);
    setConfirmDeletePkgId(null);
    setConfirmRemoveAll(false);
    setMode("add-new");
  };

  const handleOpenEditAll = () => {
    setDraftForms(packagesToFormList(savedPackages));
    setValidationError(null);
    setConfirmDeletePkgId(null);
    setConfirmRemoveAll(false);
    setMode("edit-all");
  };

  const handleOpenEditOne = (pkg: ShipmentPackageItem) => {
    setEditingPkgId(pkg.id);
    setSingleForm(packageDimensionsToForm(pkg));
    setValidationError(null);
    setConfirmDeletePkgId(null);
    setConfirmRemoveAll(false);
    setMode("edit-one");
  };

  const handleCancelMode = () => {
    setValidationError(null);
    setEditingPkgId(null);
    if (savedPackages.length > 0) {
      setMode("view");
      setDraftForms(packagesToFormList(savedPackages));
    } else {
      setDraftForms([createEmptyPackageForm()]);
      setMode("edit-all");
    }
  };

  const handleAddDraftRow = () => {
    setValidationError(null);
    setDraftForms((prev) => [...prev, createEmptyPackageForm()]);
  };

  const handleRemoveDraftRow = (idx: number) => {
    setValidationError(null);
    setDraftForms((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : [createEmptyPackageForm()]
    );
  };

  const handleUpdateDraftField = (
    idx: number,
    field: keyof Omit<PackageDimensionsFormState, "id">,
    value: string
  ) => {
    setValidationError(null);
    setDraftForms((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSaveDrafts = async () => {
    setValidationError(null);
    const result = validatePackageFormList(draftForms);
    if (!result.valid) {
      setValidationError(result.error || "Please enter valid positive numbers.");
      return;
    }
    if (result.isEmpty) {
      setValidationError(
        "Enter at least one measurement or actual gross weight before saving."
      );
      return;
    }

    const combined =
      mode === "add-new"
        ? renumberPackages([...savedPackages, ...result.packages])
        : renumberPackages(result.packages);

    const ok = await onSavePackages(combined);
    if (ok) {
      setMode("view");
    }
  };

  const handleSaveSinglePackage = async () => {
    if (!editingPkgId) return;
    setValidationError(null);
    const targetIdx = savedPackages.findIndex((p) => p.id === editingPkgId);
    const pkgLabel = targetIdx !== -1 ? `Package ${targetIdx + 1}` : "Package";
    const result = validateSinglePackageForm(singleForm, pkgLabel);

    if (!result.valid) {
      setValidationError(result.error || "Please enter valid positive numbers.");
      return;
    }
    if (result.isEmpty || !result.data) {
      setValidationError(
        "Enter at least one measurement or weight, or delete this package instead."
      );
      return;
    }

    const updated = renumberPackages(
      savedPackages.map((p) =>
        p.id === editingPkgId
          ? {
              ...result.data!,
              id: p.id,
              packageNumber: p.packageNumber,
            }
          : p
      )
    );

    const ok = await onSavePackages(updated);
    if (ok) {
      setEditingPkgId(null);
      setMode("view");
    }
  };

  const handleDeleteSinglePackage = async (pkgId: string) => {
    const remaining = renumberPackages(
      savedPackages.filter((p) => p.id !== pkgId)
    );
    if (remaining.length === 0) {
      const ok = await onRemoveAll();
      if (ok) {
        setConfirmDeletePkgId(null);
        setDraftForms([createEmptyPackageForm()]);
        setMode("edit-all");
      }
      return;
    }
    const ok = await onSavePackages(remaining);
    if (ok) {
      setConfirmDeletePkgId(null);
    }
  };

  const handleRemoveAllConfirm = async () => {
    const ok = await onRemoveAll();
    if (ok) {
      setConfirmRemoveAll(false);
      setDraftForms([createEmptyPackageForm()]);
      setMode("edit-all");
    }
  };

  const renderSummaryBox = (summary: typeof savedSummary, isPreview = false) => {
    if (summary.totalPackages === 0) return null;

    return (
      <div
        id={isPreview ? "pkg-summary-preview" : "shipment-package-summary"}
        className="rounded-xl border-2 border-[#032B73]/20 bg-white p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
          <span className="text-[11px] font-mono font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
            <Scale className="h-3.5 w-3.5" />
            <span>
              SHIPMENT PACKAGE SUMMARY {isPreview ? "(Live Preview)" : ""}
            </span>
          </span>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#032B73] text-[#FFD700]">
            Total Packages: {summary.totalPackages}
          </span>
        </div>

        {/* Per-package gross weight & DIM reference breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {summary.perPackage.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between bg-slate-50 border border-gray-100 rounded-lg px-3 py-1.5 font-mono"
            >
              <span className="font-bold text-gray-700">
                Package {item.packageNumber}:
              </span>
              <span className="text-right">
                <strong className="text-[#032B73]">
                  {item.actualWeightLbs
                    ? `${formatMeasurement(item.actualWeightLbs)} lbs`
                    : "—"}
                </strong>
                {item.dimWeightLbs !== null && (
                  <span className="text-[10px] text-gray-400 block leading-tight">
                    DIM: {formatMeasurement(item.dimWeightLbs)} lbs
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>

        {/* Separate Actual Gross Weight vs DIM Weight Totals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
          <div className="bg-[#FFD700]/20 border border-[#FFD700] rounded-lg px-4 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-[#032B73] block leading-none">
                Total Actual Gross Weight
              </span>
              <span className="text-[10px] text-[#032B73]/70">
                Sum of physical carton weights
              </span>
            </div>
            <span
              id="pkg-summary-total-actual-weight"
              className="font-mono font-black text-base sm:text-lg text-[#032B73]"
            >
              {summary.hasAnyActualWeight
                ? `${formatMeasurement(summary.totalActualWeightLbs)} lbs`
                : "Not recorded"}
            </span>
          </div>

          <div className="bg-slate-50 border border-gray-200 rounded-lg px-4 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-gray-600 block leading-none">
                Combined DIM Weight (Ref.)
              </span>
              <span className="text-[10px] text-gray-400">
                (L × W × H) ÷ {US_DIM_DIVISOR}
                {summary.packagesWithDimCount > 0 &&
                summary.packagesWithDimCount < summary.totalPackages
                  ? ` (${summary.packagesWithDimCount}/${summary.totalPackages} boxes)`
                  : ""}
              </span>
            </div>
            <span
              id="pkg-summary-total-dim-weight"
              className="font-mono font-black text-base sm:text-lg text-gray-700"
            >
              {summary.totalDimWeightLbs !== null
                ? `${formatMeasurement(summary.totalDimWeightLbs)} lbs`
                : "—"}
            </span>
          </div>
        </div>

        <p className="text-[10px] text-gray-500 flex items-start space-x-1.5 leading-relaxed pt-0.5">
          <Info className="h-3.5 w-3.5 text-gray-400 shrink-0 mt-0.5" />
          <span>
            Dimensional weight is calculated separately for reference using the standard US domestic divisor ({US_DIM_DIVISOR}) and is never substituted for actual gross weight. Final billable weight depends on the carrier&rsquo;s applicable rating and rounding rules.
          </span>
        </p>
      </div>
    );
  };

  return (
    <div
      id="admin-package-dimensions-card"
      className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-start sm:items-center space-x-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
            <Ruler className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
              PACKAGE / CARTON DETAILS
            </h4>
            <p className="text-[11px] text-gray-500">
              Internal box dimensions &amp; gross weights under AWB{" "}
              <span className="font-mono font-bold text-[#032B73]">
                {trackingNumber}
              </span>{" "}
              (hidden from customer tracking page).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedPackages.length > 0 && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-[#032B73] border border-blue-200">
              {savedPackages.length} {savedPackages.length === 1 ? "Package" : "Packages"}
            </span>
          )}
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider w-fit">
            Admin Only
          </span>
        </div>
      </div>

      {validationError && (
        <div
          id="pkg-dimensions-error"
          className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-xs text-red-700 flex items-center space-x-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* VIEW MODE: Organized Table (desktop) + Cards (mobile) + Package Summary */}
      {mode === "view" && savedPackages.length > 0 && (
        <div className="space-y-4">
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-200 font-mono text-[10px] uppercase tracking-wider text-gray-500">
                    <th className="py-2.5 px-3">Package</th>
                    <th className="py-2.5 px-3">Contents</th>
                    <th className="py-2.5 px-3">Dimensions</th>
                    <th className="py-2.5 px-3">Actual Wt</th>
                    <th className="py-2.5 px-3">DIM Wt</th>
                    <th className="py-2.5 px-3">Chargeable</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono">
                  {savedPackages.map((pkg) => {
                    const dimUnit = pkg.dimensionUnit === "cm" ? "cm" : "in";
                    const wtUnit = pkg.weightUnit === "kg" ? "kg" : "lbs";
                    const dimRes = calculateDimWeightForPackage(pkg);
                    const chgRes = calculateChargeableWeightForPackage(pkg);
                    const hasAllDims = Boolean(pkg.lengthIn && pkg.widthIn && pkg.heightIn);
                    const isConfirmingDel = confirmDeletePkgId === pkg.id;
                    return (
                      <tr key={pkg.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-[#032B73] whitespace-nowrap">
                          <span className="inline-flex items-center space-x-1.5">
                            <Package className="h-3.5 w-3.5 shrink-0" />
                            <span>Package {pkg.packageNumber}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-gray-700 font-sans">
                          {pkg.description || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-gray-800 whitespace-nowrap">
                          {hasAllDims
                            ? `${formatMeasurement(pkg.lengthIn)}×${formatMeasurement(pkg.widthIn)}×${formatMeasurement(pkg.heightIn)} ${dimUnit}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[#032B73] whitespace-nowrap">
                          {pkg.actualWeightLbs
                            ? `${formatMeasurement(pkg.actualWeightLbs)} ${wtUnit}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                          {dimRes !== null ? `${formatMeasurement(dimRes.value)} ${dimRes.unit}` : "—"}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-gray-800 whitespace-nowrap">
                          {chgRes !== null ? `${formatMeasurement(chgRes.value)} ${chgRes.unit}` : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isConfirmingDel ? (
                            <div className="inline-flex items-center space-x-1.5">
                              <button
                                type="button"
                                disabled={saving || removing}
                                onClick={() => handleDeleteSinglePackage(pkg.id)}
                                className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-[10px] font-bold"
                              >
                                {saving || removing ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  "Confirm"
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePkgId(null)}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2 py-1 rounded text-[10px] font-bold"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center space-x-1">
                              <button
                                type="button"
                                title={`Edit Package ${pkg.packageNumber}`}
                                onClick={() => handleOpenEditOne(pkg)}
                                className="p-1.5 text-gray-500 hover:text-[#032B73] hover:bg-blue-50 rounded transition-colors"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title={`Delete Package ${pkg.packageNumber}`}
                                onClick={() => setConfirmDeletePkgId(pkg.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2.5">
            {savedPackages.map((pkg) => {
              const dimUnit = pkg.dimensionUnit === "cm" ? "cm" : "in";
              const wtUnit = pkg.weightUnit === "kg" ? "kg" : "lbs";
              const dimRes = calculateDimWeightForPackage(pkg);
              const chgRes = calculateChargeableWeightForPackage(pkg);
              const isConfirmingDel = confirmDeletePkgId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  className="bg-white rounded-xl border border-gray-200 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                    <span className="font-mono font-bold text-xs text-[#032B73] flex items-center space-x-1.5">
                      <Package className="h-3.5 w-3.5" />
                      <span>Package {pkg.packageNumber}</span>
                    </span>
                    {isConfirmingDel ? (
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          disabled={saving || removing}
                          onClick={() => handleDeleteSinglePackage(pkg.id)}
                          className="bg-red-600 text-white px-2.5 py-1 rounded text-[10px] font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePkgId(null)}
                          className="bg-gray-200 text-gray-700 px-2 py-1 rounded text-[10px] font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditOne(pkg)}
                          className="p-1.5 text-[#032B73] bg-blue-50 rounded"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePkgId(pkg.id)}
                          className="p-1.5 text-red-600 bg-red-50 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  {pkg.description && (
                    <p className="text-xs text-gray-700">
                      <span className="text-[9px] font-mono text-gray-400 uppercase mr-1">Contents:</span>
                      {pkg.description}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">Length</span>
                      <strong>{pkg.lengthIn ? `${formatMeasurement(pkg.lengthIn)} ${dimUnit}` : "—"}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">Width</span>
                      <strong>{pkg.widthIn ? `${formatMeasurement(pkg.widthIn)} ${dimUnit}` : "—"}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">Height</span>
                      <strong>{pkg.heightIn ? `${formatMeasurement(pkg.heightIn)} ${dimUnit}` : "—"}</strong>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-gray-50 font-mono text-xs">
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">Actual Wt</span>
                      <strong className="text-[#032B73]">
                        {pkg.actualWeightLbs ? `${formatMeasurement(pkg.actualWeightLbs)} ${wtUnit}` : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">DIM Wt</span>
                      <strong className="text-gray-600">
                        {dimRes !== null ? `${formatMeasurement(dimRes.value)} ${dimRes.unit}` : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 uppercase block">Chargeable</span>
                      <strong className="text-gray-900">
                        {chgRes !== null ? `${formatMeasurement(chgRes.value)} ${chgRes.unit}` : "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Automatic Shipment Package Summary */}
          {renderSummaryBox(savedSummary, false)}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              {!confirmRemoveAll ? (
                <button
                  id="btn-remove-pkg-trigger"
                  type="button"
                  onClick={() => setConfirmRemoveAll(true)}
                  disabled={removing}
                  className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove All</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-semibold text-red-700">
                    Remove all {savedPackages.length} packages?
                  </span>
                  <button
                    id="btn-remove-pkg-confirm"
                    type="button"
                    disabled={removing}
                    onClick={handleRemoveAllConfirm}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1"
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
                    onClick={() => setConfirmRemoveAll(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-edit-all-packages"
                type="button"
                onClick={handleOpenEditAll}
                className="inline-flex items-center space-x-1.5 bg-white hover:bg-gray-100 text-[#032B73] border border-[#032B73]/30 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit All</span>
              </button>

              <button
                id="btn-add-another-package-view"
                type="button"
                onClick={handleOpenAddNew}
                className="inline-flex items-center space-x-1.5 bg-[#032B73] hover:bg-blue-900 text-[#FFD700] px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wide shadow-sm transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ADD ANOTHER PACKAGE</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SINGLE PACKAGE MODE */}
      {mode === "edit-one" && editingPkgId && (
        <div className="bg-white rounded-xl border-2 border-[#032B73]/25 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <span className="text-xs font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
              <Package className="h-4 w-4" />
              <span>
                Edit Package{" "}
                {savedPackages.find((p) => p.id === editingPkgId)?.packageNumber ?? ""}
              </span>
            </span>
            {calculateDimWeightFromForm(singleForm) !== null && (
              <span className="text-[10px] font-mono font-bold bg-slate-100 text-gray-700 border border-gray-200 px-2 py-0.5 rounded-full">
                DIM Weight (÷{singleForm.dimensionUnit === "cm" ? "5000" : US_DIM_DIVISOR}):{" "}
                {formatMeasurement(calculateDimWeightFromForm(singleForm)!)}{" "}
                {singleForm.dimensionUnit === "cm" ? "kg" : "lbs"}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1 sm:col-span-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Description / Contents (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Apparel, dry foodstuffs..."
                value={singleForm.description || ""}
                onChange={(e) => {
                  setValidationError(null);
                  setSingleForm({ ...singleForm, description: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Dimension Unit
              </label>
              <select
                value={singleForm.dimensionUnit || "in"}
                onChange={(e) =>
                  setSingleForm({
                    ...singleForm,
                    dimensionUnit: e.target.value === "cm" ? "cm" : "in",
                  })
                }
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              >
                <option value="in">Inches (in)</option>
                <option value="cm">Centimeters (cm)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Weight Unit
              </label>
              <select
                value={singleForm.weightUnit || "lbs"}
                onChange={(e) =>
                  setSingleForm({
                    ...singleForm,
                    weightUnit: e.target.value === "kg" ? "kg" : "lbs",
                  })
                }
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              >
                <option value="lbs">Pounds (lbs)</option>
                <option value="kg">Kilograms (kg)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Length ({singleForm.dimensionUnit === "cm" ? "cm" : "inches"})
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                placeholder={singleForm.dimensionUnit === "cm" ? "e.g. 60" : "e.g. 24"}
                value={singleForm.lengthIn}
                onChange={(e) => {
                  setValidationError(null);
                  setSingleForm({ ...singleForm, lengthIn: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Width ({singleForm.dimensionUnit === "cm" ? "cm" : "inches"})
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                placeholder={singleForm.dimensionUnit === "cm" ? "e.g. 40" : "e.g. 16"}
                value={singleForm.widthIn}
                onChange={(e) => {
                  setValidationError(null);
                  setSingleForm({ ...singleForm, widthIn: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-gray-600 uppercase block">
                Height ({singleForm.dimensionUnit === "cm" ? "cm" : "inches"})
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                placeholder={singleForm.dimensionUnit === "cm" ? "e.g. 38" : "e.g. 15"}
                value={singleForm.heightIn}
                onChange={(e) => {
                  setValidationError(null);
                  setSingleForm({ ...singleForm, heightIn: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-[#032B73] uppercase block">
                Actual Weight ({singleForm.weightUnit === "kg" ? "kg" : "lbs"})
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                placeholder={singleForm.weightUnit === "kg" ? "e.g. 9.5" : "e.g. 21"}
                value={singleForm.actualWeightLbs}
                onChange={(e) => {
                  setValidationError(null);
                  setSingleForm({ ...singleForm, actualWeightLbs: e.target.value });
                }}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={handleCancelMode}
              className="inline-flex items-center space-x-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-xs font-bold"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
            <button
              id="btn-save-single-pkg"
              type="button"
              disabled={saving}
              onClick={handleSaveSinglePackage}
              className="inline-flex items-center space-x-1.5 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black shadow-sm"
            >
              {saving ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Package Changes</span>
            </button>
          </div>
        </div>
      )}

      {/* MULTI-PACKAGE ENTRY / ADD-NEW / EDIT-ALL MODE */}
      {(mode === "edit-all" || mode === "add-new") && (
        <div className="space-y-3.5">
          {mode === "add-new" && (
            <p className="text-xs font-semibold text-[#032B73] bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
              Adding new package(s) to <strong>{trackingNumber}</strong> alongside{" "}
              {savedPackages.length} existing{" "}
              {savedPackages.length === 1 ? "package" : "packages"}.
            </p>
          )}

          {draftForms.map((form, idx) => {
            const displayPkgNum =
              mode === "add-new" ? savedPackages.length + idx + 1 : idx + 1;
            const liveDim = calculateDimWeightFromForm(form);

            return (
              <div
                key={form.id || idx}
                id={`pkg-form-card-${displayPkgNum}`}
                className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
                    <Package className="h-3.5 w-3.5" />
                    <span>Package {displayPkgNum}</span>
                  </span>

                  <div className="flex items-center space-x-2">
                    {liveDim !== null && (
                      <span className="text-[10px] font-mono font-bold bg-slate-100 text-gray-600 border border-gray-200 px-2 py-0.5 rounded-full">
                        DIM (÷{form.dimensionUnit === "cm" ? "5000" : US_DIM_DIVISOR}): {formatMeasurement(liveDim)}{" "}
                        {form.dimensionUnit === "cm" ? "kg" : "lbs"}
                      </span>
                    )}
                    {draftForms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDraftRow(idx)}
                        className="inline-flex items-center space-x-1 text-[10px] font-bold text-red-600 hover:bg-red-50 border border-red-200 px-2 py-0.5 rounded transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-desc-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Description / Contents (Optional)
                    </label>
                    <input
                      id={`pkg-desc-${displayPkgNum}`}
                      type="text"
                      placeholder="e.g. Apparel, cosmetics..."
                      value={form.description || ""}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "description", e.target.value)
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-dim-unit-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Dimension Unit
                    </label>
                    <select
                      id={`pkg-dim-unit-${displayPkgNum}`}
                      value={form.dimensionUnit || "in"}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "dimensionUnit", e.target.value === "cm" ? "cm" : "in")
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    >
                      <option value="in">Inches (in)</option>
                      <option value="cm">Centimeters (cm)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-wt-unit-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Weight Unit
                    </label>
                    <select
                      id={`pkg-wt-unit-${displayPkgNum}`}
                      value={form.weightUnit || "lbs"}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "weightUnit", e.target.value === "kg" ? "kg" : "lbs")
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    >
                      <option value="lbs">Pounds (lbs)</option>
                      <option value="kg">Kilograms (kg)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-length-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Length ({form.dimensionUnit === "cm" ? "cm" : "inches"})
                    </label>
                    <input
                      id={`pkg-length-${displayPkgNum}`}
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder={form.dimensionUnit === "cm" ? "e.g. 60" : "e.g. 24"}
                      value={form.lengthIn}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "lengthIn", e.target.value)
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-width-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Width ({form.dimensionUnit === "cm" ? "cm" : "inches"})
                    </label>
                    <input
                      id={`pkg-width-${displayPkgNum}`}
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder={form.dimensionUnit === "cm" ? "e.g. 40" : "e.g. 16"}
                      value={form.widthIn}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "widthIn", e.target.value)
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-height-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                    >
                      Height ({form.dimensionUnit === "cm" ? "cm" : "inches"})
                    </label>
                    <input
                      id={`pkg-height-${displayPkgNum}`}
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder={form.dimensionUnit === "cm" ? "e.g. 38" : "e.g. 15"}
                      value={form.heightIn}
                      onChange={(e) =>
                        handleUpdateDraftField(idx, "heightIn", e.target.value)
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`pkg-weight-${displayPkgNum}`}
                      className="text-[10px] font-mono font-bold text-[#032B73] uppercase block"
                    >
                      Actual Weight ({form.weightUnit === "kg" ? "kg" : "lbs"})
                    </label>
                    <input
                      id={`pkg-weight-${displayPkgNum}`}
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder={form.weightUnit === "kg" ? "e.g. 9.5" : "e.g. 21"}
                      value={form.actualWeightLbs}
                      onChange={(e) =>
                        handleUpdateDraftField(
                          idx,
                          "actualWeightLbs",
                          e.target.value
                        )
                      }
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                    />
                  </div>
                </div>
              </div>
            );
          })}

          <button
            id="btn-add-another-package"
            type="button"
            onClick={handleAddDraftRow}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-1.5 bg-white hover:bg-blue-50 text-[#032B73] border-2 border-dashed border-[#032B73]/40 hover:border-[#032B73] px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wide transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>ADD ANOTHER PACKAGE</span>
          </button>

          {/* Live Summary Preview */}
          {renderSummaryBox(draftSummary, true)}

          <p className="text-[10px] text-gray-400">
            Saving package measurements does not overwrite the original international shipment weight (KG) or create duplicate Shipplix AWBs.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200">
            {savedPackages.length > 0 && (
              <button
                id="btn-cancel-pkg-edit"
                type="button"
                onClick={handleCancelMode}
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
              onClick={handleSaveDrafts}
              className="inline-flex items-center space-x-1.5 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black shadow-sm transition-colors"
            >
              {saving ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {mode === "add-new"
                  ? "Save New Package(s)"
                  : savedPackages.length > 0
                    ? "Save All Package Changes"
                    : "Save Package Details"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
