import {
  NotificationEntry,
  PackageDimensionsInfo,
  ShipmentPackageItem,
} from "../types.js";

export const PACKAGE_DIMENSIONS_RECORD_ID = "internal-package-dimensions";
export const US_DIM_DIVISOR = 139;
export const METRIC_DIM_DIVISOR = 5000;
export const KG_TO_LBS = 2.20462;

export interface PackageDimensionsFormState {
  id?: string;
  description?: string;
  lengthIn: string;
  widthIn: string;
  heightIn: string;
  dimensionUnit?: "in" | "cm";
  actualWeightLbs: string;
  weightUnit?: "lbs" | "kg";
}

export const EMPTY_PACKAGE_DIMENSIONS_FORM: PackageDimensionsFormState = {
  description: "",
  lengthIn: "",
  widthIn: "",
  heightIn: "",
  dimensionUnit: "in",
  actualWeightLbs: "",
  weightUnit: "lbs",
};

export interface DimWeightResult {
  value: number;
  unit: "lbs" | "kg";
  divisor: number;
}

export interface ChargeableWeightResult {
  value: number;
  unit: "lbs" | "kg";
  basis: "actual" | "dimensional";
}

export interface PackagesSummary {
  totalPackages: number;
  totalActualWeightLbs: number;
  hasAnyActualWeight: boolean;
  totalDimWeightLbs: number | null;
  packagesWithDimCount: number;
  perPackage: Array<{
    id: string;
    packageNumber: number;
    actualWeightLbs?: number;
    dimWeightLbs: number | null;
  }>;
}

/**
 * Creates a unique ID for a new carton/package entry under an AWB.
 */
export function createPackageItemId(): string {
  return `pkg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Creates a fresh empty package measurement form row.
 */
export function createEmptyPackageForm(): PackageDimensionsFormState {
  return {
    id: createPackageItemId(),
    description: "",
    lengthIn: "",
    widthIn: "",
    heightIn: "",
    dimensionUnit: "in",
    actualWeightLbs: "",
    weightUnit: "lbs",
  };
}

/**
 * Formats a positive decimal measurement cleanly without trailing zeros.
 * Example: 24 -> "24", 12.5 -> "12.5", 21.4 -> "21.4"
 */
export function formatMeasurement(value?: number): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return "";
  }
  return Number.isInteger(value)
    ? String(value)
    : String(parseFloat(value.toFixed(2)));
}

/**
 * Returns true if a package entry contains at least one positive measurement or weight.
 */
export function hasAnyPackageValue(
  pkg: Partial<ShipmentPackageItem | PackageDimensionsInfo>
): boolean {
  const hasDesc = "description" in pkg && typeof pkg.description === "string" && pkg.description.trim().length > 0;
  return (
    hasDesc ||
    (typeof pkg.lengthIn === "number" && pkg.lengthIn > 0) ||
    (typeof pkg.widthIn === "number" && pkg.widthIn > 0) ||
    (typeof pkg.heightIn === "number" && pkg.heightIn > 0) ||
    (typeof pkg.actualWeightLbs === "number" && pkg.actualWeightLbs > 0)
  );
}

/**
 * Renumbers packages sequentially (1, 2, 3...) after additions or deletions.
 */
export function renumberPackages(
  packages: ShipmentPackageItem[]
): ShipmentPackageItem[] {
  return packages.map((pkg, idx) => ({
    ...pkg,
    id: pkg.id || createPackageItemId(),
    packageNumber: idx + 1,
  }));
}

/**
 * Calculates dimensional weight for a single package using the standard US
 * domestic divisor of 139: (Length × Width × Height) ÷ 139.
 * Returns null if any of the three dimensions is missing or non-positive.
 * Never substitutes DIM weight for actual gross weight.
 */
export function calculateDimWeightLbs(pkg: {
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
}): number | null {
  const { lengthIn, widthIn, heightIn } = pkg;
  if (
    typeof lengthIn !== "number" ||
    !Number.isFinite(lengthIn) ||
    lengthIn <= 0 ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    return null;
  }
  const dim = (lengthIn * widthIn * heightIn) / US_DIM_DIVISOR;
  return parseFloat(dim.toFixed(2));
}

/**
 * Unit-aware volumetric/dimensional weight calculation for a single package.
 * - Inches (default / existing records): (L × W × H) ÷ 139 => lbs
 * - Centimeters: (L × W × H) ÷ 5000 => kg
 * Returns null if any of L, W, H is missing or non-positive. Never fabricates values.
 */
export function calculateDimWeightForPackage(pkg: {
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
  dimensionUnit?: "in" | "cm";
}): DimWeightResult | null {
  const { lengthIn, widthIn, heightIn, dimensionUnit = "in" } = pkg;
  if (
    typeof lengthIn !== "number" ||
    !Number.isFinite(lengthIn) ||
    lengthIn <= 0 ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    return null;
  }
  const divisor = dimensionUnit === "cm" ? METRIC_DIM_DIVISOR : US_DIM_DIVISOR;
  const unit: "lbs" | "kg" = dimensionUnit === "cm" ? "kg" : "lbs";
  return {
    value: parseFloat(((lengthIn * widthIn * heightIn) / divisor).toFixed(2)),
    unit,
    divisor,
  };
}

/**
 * Computes chargeable weight strictly when BOTH actual weight and complete
 * dimensions are recorded. Never invents or assumes missing measurements.
 */
export function calculateChargeableWeightForPackage(pkg: {
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
  dimensionUnit?: "in" | "cm";
  actualWeightLbs?: number;
  weightUnit?: "lbs" | "kg";
}): ChargeableWeightResult | null {
  const { actualWeightLbs, weightUnit = "lbs" } = pkg;
  if (
    typeof actualWeightLbs !== "number" ||
    !Number.isFinite(actualWeightLbs) ||
    actualWeightLbs <= 0
  ) {
    return null;
  }
  const dim = calculateDimWeightForPackage(pkg);
  if (!dim) return null;

  let dimInActualUnit = dim.value;
  if (dim.unit !== weightUnit) {
    dimInActualUnit =
      dim.unit === "kg" && weightUnit === "lbs"
        ? parseFloat((dim.value * KG_TO_LBS).toFixed(2))
        : parseFloat((dim.value / KG_TO_LBS).toFixed(2));
  }

  if (dimInActualUnit > actualWeightLbs) {
    return { value: dimInActualUnit, unit: weightUnit, basis: "dimensional" };
  }
  return {
    value: parseFloat(actualWeightLbs.toFixed(2)),
    unit: weightUnit,
    basis: "actual",
  };
}

/**
 * Calculates live dimensional weight preview directly from string form fields.
 */
export function calculateDimWeightFromForm(
  form: PackageDimensionsFormState
): number | null {
  const dim = calculateDimWeightForPackage({
    lengthIn: Number.isFinite(Number(form.lengthIn.trim())) ? Number(form.lengthIn.trim()) : undefined,
    widthIn: Number.isFinite(Number(form.widthIn.trim())) ? Number(form.widthIn.trim()) : undefined,
    heightIn: Number.isFinite(Number(form.heightIn.trim())) ? Number(form.heightIn.trim()) : undefined,
    dimensionUnit: form.dimensionUnit || "in",
  });
  return dim ? dim.value : null;
}

/**
 * Reads all saved packages/cartons under one Shipplix AWB from the shipment's
 * notifications JSONB array. Seamlessly converts legacy single-package records
 * into a 1-item array for full backward compatibility.
 */
export function getShipmentPackages(
  notifications: NotificationEntry[] = []
): ShipmentPackageItem[] {
  const entry = notifications.find(
    (n) =>
      n.id === PACKAGE_DIMENSIONS_RECORD_ID ||
      n.type === "package_dimensions"
  );
  const info = entry?.packageDimensions;
  if (!info) return [];

  if (Array.isArray(info.packages) && info.packages.length > 0) {
    const validItems = info.packages.filter((item) => item && hasAnyPackageValue(item));
    return renumberPackages(validItems);
  }

  // Backward compatibility: legacy single-package record
  if (hasAnyPackageValue(info)) {
    return [
      {
        id: "pkg-legacy-1",
        packageNumber: 1,
        ...(typeof info.lengthIn === "number" && info.lengthIn > 0
          ? { lengthIn: info.lengthIn }
          : {}),
        ...(typeof info.widthIn === "number" && info.widthIn > 0
          ? { widthIn: info.widthIn }
          : {}),
        ...(typeof info.heightIn === "number" && info.heightIn > 0
          ? { heightIn: info.heightIn }
          : {}),
        ...(typeof info.actualWeightLbs === "number" && info.actualWeightLbs > 0
          ? { actualWeightLbs: info.actualWeightLbs }
          : {}),
        ...(info.updatedAt ? { updatedAt: info.updatedAt } : {}),
      },
    ];
  }

  return [];
}

/**
 * Legacy helper returning single-package record info (first package if multi-package).
 */
export function getPackageDimensions(
  notifications: NotificationEntry[] = []
): PackageDimensionsInfo | null {
  const packages = getShipmentPackages(notifications);
  if (packages.length === 0) return null;
  const first = packages[0];
  return {
    ...(first.lengthIn !== undefined ? { lengthIn: first.lengthIn } : {}),
    ...(first.widthIn !== undefined ? { widthIn: first.widthIn } : {}),
    ...(first.heightIn !== undefined ? { heightIn: first.heightIn } : {}),
    ...(first.actualWeightLbs !== undefined
      ? { actualWeightLbs: first.actualWeightLbs }
      : {}),
    packages,
    updatedAt: first.updatedAt,
  };
}

/**
 * Computes automatic totals & dimensional weight reference summary across all
 * packages under one Shipplix AWB.
 */
export function calculatePackagesSummary(
  packages: ShipmentPackageItem[]
): PackagesSummary {
  let totalActual = 0;
  let hasAnyActualWeight = false;
  let totalDim = 0;
  let packagesWithDimCount = 0;

  const perPackage = packages.map((pkg, idx) => {
    const num = pkg.packageNumber || idx + 1;
    if (
      typeof pkg.actualWeightLbs === "number" &&
      Number.isFinite(pkg.actualWeightLbs) &&
      pkg.actualWeightLbs > 0
    ) {
      totalActual += pkg.actualWeightLbs;
      hasAnyActualWeight = true;
    }

    const dimWeightLbs = calculateDimWeightLbs(pkg);
    if (dimWeightLbs !== null) {
      totalDim += dimWeightLbs;
      packagesWithDimCount += 1;
    }

    return {
      id: pkg.id || `pkg-${num}`,
      packageNumber: num,
      actualWeightLbs: pkg.actualWeightLbs,
      dimWeightLbs,
    };
  });

  return {
    totalPackages: packages.length,
    totalActualWeightLbs: parseFloat(totalActual.toFixed(2)),
    hasAnyActualWeight,
    totalDimWeightLbs:
      packagesWithDimCount > 0 ? parseFloat(totalDim.toFixed(2)) : null,
    packagesWithDimCount,
    perPackage,
  };
}

/**
 * Computes live summary directly from draft form rows while the admin is typing.
 */
export function calculateDraftFormsSummary(
  forms: PackageDimensionsFormState[]
): PackagesSummary {
  const draftItems: ShipmentPackageItem[] = [];
  forms.forEach((f, idx) => {
    const l = Number(f.lengthIn.trim());
    const w = Number(f.widthIn.trim());
    const h = Number(f.heightIn.trim());
    const wt = Number(f.actualWeightLbs.trim());

    const item: ShipmentPackageItem = {
      id: f.id || `draft-${idx + 1}`,
      packageNumber: idx + 1,
      ...(f.lengthIn.trim() && Number.isFinite(l) && l > 0
        ? { lengthIn: parseFloat(l.toFixed(2)) }
        : {}),
      ...(f.widthIn.trim() && Number.isFinite(w) && w > 0
        ? { widthIn: parseFloat(w.toFixed(2)) }
        : {}),
      ...(f.heightIn.trim() && Number.isFinite(h) && h > 0
        ? { heightIn: parseFloat(h.toFixed(2)) }
        : {}),
      ...(f.actualWeightLbs.trim() && Number.isFinite(wt) && wt > 0
        ? { actualWeightLbs: parseFloat(wt.toFixed(2)) }
        : {}),
    };

    if (hasAnyPackageValue(item)) {
      draftItems.push(item);
    }
  });

  return calculatePackagesSummary(draftItems);
}

/**
 * Converts saved single package info into controlled form string values.
 */
export function packageDimensionsToForm(
  info: Partial<PackageDimensionsInfo | ShipmentPackageItem> | null
): PackageDimensionsFormState {
  if (!info) return createEmptyPackageForm();
  return {
    id: ("id" in info && info.id) ? info.id : createPackageItemId(),
    description: ("description" in info && info.description) ? info.description : "",
    lengthIn: formatMeasurement(info.lengthIn),
    widthIn: formatMeasurement(info.widthIn),
    heightIn: formatMeasurement(info.heightIn),
    dimensionUnit: ("dimensionUnit" in info && info.dimensionUnit === "cm") ? "cm" : "in",
    actualWeightLbs: formatMeasurement(info.actualWeightLbs),
    weightUnit: ("weightUnit" in info && info.weightUnit === "kg") ? "kg" : "lbs",
  };
}

/**
 * Converts an array of saved packages into controlled form rows.
 */
export function packagesToFormList(
  packages: ShipmentPackageItem[]
): PackageDimensionsFormState[] {
  if (packages.length === 0) return [createEmptyPackageForm()];
  return packages.map((pkg) => packageDimensionsToForm(pkg));
}

/**
 * Validates one package form row. Every non-empty value must be a finite positive number (> 0).
 */
export function validateSinglePackageForm(
  form: PackageDimensionsFormState,
  labelPrefix = ""
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  data?: Omit<ShipmentPackageItem, "packageNumber">;
} {
  const prefix = labelPrefix ? `${labelPrefix}: ` : "";

  const parseField = (
    raw: string,
    label: string
  ): { value?: number; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      return { error: `${prefix}${label} must be a positive number.` };
    }
    return { value: parseFloat(num.toFixed(2)) };
  };

  const dimUnit: "in" | "cm" = form.dimensionUnit === "cm" ? "cm" : "in";
  const weightUnit: "lbs" | "kg" = form.weightUnit === "kg" ? "kg" : "lbs";
  const description = (form.description || "").trim();
  const dimLabel = dimUnit === "cm" ? "cm" : "inches";

  const l = parseField(form.lengthIn, `Length (${dimLabel})`);
  if (l.error) return { valid: false, isEmpty: false, error: l.error };

  const w = parseField(form.widthIn, `Width (${dimLabel})`);
  if (w.error) return { valid: false, isEmpty: false, error: w.error };

  const h = parseField(form.heightIn, `Height (${dimLabel})`);
  if (h.error) return { valid: false, isEmpty: false, error: h.error };

  const wt = parseField(form.actualWeightLbs, `Actual Gross Weight (${weightUnit})`);
  if (wt.error) return { valid: false, isEmpty: false, error: wt.error };

  const isEmpty =
    l.value === undefined &&
    w.value === undefined &&
    h.value === undefined &&
    wt.value === undefined &&
    !description;

  if (isEmpty) {
    return { valid: true, isEmpty: true };
  }

  return {
    valid: true,
    isEmpty: false,
    data: {
      id: form.id || createPackageItemId(),
      ...(description ? { description } : {}),
      ...(l.value !== undefined ? { lengthIn: l.value } : {}),
      ...(w.value !== undefined ? { widthIn: w.value } : {}),
      ...(h.value !== undefined ? { heightIn: h.value } : {}),
      ...(dimUnit === "cm" ? { dimensionUnit: "cm" } : { dimensionUnit: "in" }),
      ...(wt.value !== undefined ? { actualWeightLbs: wt.value } : {}),
      ...(weightUnit === "kg" ? { weightUnit: "kg" } : { weightUnit: "lbs" }),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Legacy single-package validation helper (kept for compatibility).
 */
export function validatePackageDimensionsForm(
  form: PackageDimensionsFormState
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  data?: PackageDimensionsInfo;
} {
  const res = validateSinglePackageForm(form);
  if (!res.valid || res.isEmpty || !res.data) {
    return {
      valid: res.valid,
      isEmpty: res.isEmpty,
      ...(res.error ? { error: res.error } : {}),
    };
  }
  const { id: _id, ...rest } = res.data;
  return { valid: true, isEmpty: false, data: rest };
}

/**
 * Validates an unlimited list of package forms. Skips completely blank rows,
 * rejects any row containing non-positive or invalid values, and sequentially
 * numbers all valid packages.
 */
export function validatePackageFormList(
  forms: PackageDimensionsFormState[]
): {
  valid: boolean;
  isEmpty: boolean;
  error?: string;
  packages: ShipmentPackageItem[];
} {
  const validItems: ShipmentPackageItem[] = [];

  for (let i = 0; i < forms.length; i += 1) {
    const labelPrefix = forms.length > 1 ? `Package ${i + 1}` : "";
    const res = validateSinglePackageForm(forms[i], labelPrefix);
    if (!res.valid) {
      return {
        valid: false,
        isEmpty: false,
        error: res.error,
        packages: [],
      };
    }
    if (!res.isEmpty && res.data) {
      validItems.push({
        ...res.data,
        packageNumber: validItems.length + 1,
      });
    }
  }

  return {
    valid: true,
    isEmpty: validItems.length === 0,
    packages: validItems,
  };
}

/**
 * Formats a compact one-line summary for a single package.
 * Example: "24×16×15 in • 21 lbs"
 */
export function formatPackageDimensionsSummary(
  info: Partial<PackageDimensionsInfo | ShipmentPackageItem>
): string {
  const parts: string[] = [];
  const l = formatMeasurement(info.lengthIn);
  const w = formatMeasurement(info.widthIn);
  const h = formatMeasurement(info.heightIn);
  const wt = formatMeasurement(info.actualWeightLbs);
  const dimUnit = "dimensionUnit" in info && info.dimensionUnit === "cm" ? "cm" : "in";
  const weightUnit = "weightUnit" in info && info.weightUnit === "kg" ? "kg" : "lbs";

  if (l && w && h) {
    parts.push(`${l}×${w}×${h} ${dimUnit}`);
  } else {
    const partial: string[] = [];
    if (l) partial.push(`L:${l}${dimUnit}`);
    if (w) partial.push(`W:${w}${dimUnit}`);
    if (h) partial.push(`H:${h}${dimUnit}`);
    if (partial.length > 0) parts.push(partial.join(" "));
  }

  if (wt) {
    parts.push(`${wt} ${weightUnit}`);
  }

  return parts.join(" • ");
}

/**
 * Formats a compact Fleet table badge summary for 1 or more packages under an AWB.
 * Example (1 pkg): "24×16×15 in • 21 lbs"
 * Example (3 pkgs): "3 Pkgs • 48.5 lbs"
 */
export function formatShipmentPackagesSummaryBadge(
  packages: ShipmentPackageItem[]
): string {
  if (packages.length === 0) return "";
  if (packages.length === 1) {
    return formatPackageDimensionsSummary(packages[0]);
  }
  const summary = calculatePackagesSummary(packages);
  const countLabel = `${summary.totalPackages} Pkgs`;
  if (summary.hasAnyActualWeight) {
    return `${countLabel} • ${formatMeasurement(summary.totalActualWeightLbs)} lbs`;
  }
  return countLabel;
}

/**
 * Saves or updates all packages under the same single Shipplix AWB inside the
 * existing notifications JSONB array, preserving all email/whatsapp entries.
 */
export function upsertShipmentPackagesInNotifications(
  notifications: NotificationEntry[] = [],
  packages: ShipmentPackageItem[]
): NotificationEntry[] {
  const normalized = renumberPackages(
    packages.filter((item) => item && hasAnyPackageValue(item))
  );

  if (normalized.length === 0) {
    return removePackageDimensionsFromNotifications(notifications);
  }

  const withoutExisting = notifications.filter(
    (n) =>
      n.id !== PACKAGE_DIMENSIONS_RECORD_ID &&
      n.type !== "package_dimensions"
  );

  const nowStr = new Date().toISOString();
  const first = normalized[0];
  const packageDimensions: PackageDimensionsInfo = {
    // Mirror single-package fields on top level only when there is 1 package
    ...(normalized.length === 1 && first.lengthIn !== undefined
      ? { lengthIn: first.lengthIn }
      : {}),
    ...(normalized.length === 1 && first.widthIn !== undefined
      ? { widthIn: first.widthIn }
      : {}),
    ...(normalized.length === 1 && first.heightIn !== undefined
      ? { heightIn: first.heightIn }
      : {}),
    ...(normalized.length === 1 && first.actualWeightLbs !== undefined
      ? { actualWeightLbs: first.actualWeightLbs }
      : {}),
    packages: normalized.map((pkg) => ({
      ...pkg,
      updatedAt: pkg.updatedAt || nowStr,
    })),
    updatedAt: nowStr,
  };

  const record: NotificationEntry = {
    id: PACKAGE_DIMENSIONS_RECORD_ID,
    timestamp: nowStr,
    type: "package_dimensions",
    recipient: "internal",
    milestoneName: "Package / Carton Details",
    status: "sent",
    packageDimensions,
  };

  return [...withoutExisting, record];
}

/**
 * Legacy single-package upsert helper (kept for compatibility).
 */
export function upsertPackageDimensionsInNotifications(
  notifications: NotificationEntry[] = [],
  info: PackageDimensionsInfo
): NotificationEntry[] {
  if (Array.isArray(info.packages) && info.packages.length > 0) {
    return upsertShipmentPackagesInNotifications(notifications, info.packages);
  }
  return upsertShipmentPackagesInNotifications(notifications, [
    {
      id: createPackageItemId(),
      packageNumber: 1,
      ...(info.lengthIn !== undefined ? { lengthIn: info.lengthIn } : {}),
      ...(info.widthIn !== undefined ? { widthIn: info.widthIn } : {}),
      ...(info.heightIn !== undefined ? { heightIn: info.heightIn } : {}),
      ...(info.actualWeightLbs !== undefined
        ? { actualWeightLbs: info.actualWeightLbs }
        : {}),
      updatedAt: info.updatedAt || new Date().toISOString(),
    },
  ]);
}

/**
 * Removes the internal package dimensions record from a shipment's notifications
 * array while keeping all email/whatsapp notification entries intact.
 */
export function removePackageDimensionsFromNotifications(
  notifications: NotificationEntry[] = []
): NotificationEntry[] {
  return notifications.filter(
    (n) =>
      n.id !== PACKAGE_DIMENSIONS_RECORD_ID &&
      n.type !== "package_dimensions"
  );
}
