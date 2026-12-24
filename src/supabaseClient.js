import { createClient } from "@supabase/supabase-js";

// Load from environment variables (checking both Vite and standard Node process.env contexts) with the hardcoded values as fallbacks
const SUPABASE_URL = 
  (typeof process !== "undefined" && process.env?.SUPABASE_URL) ||
  (typeof process !== "undefined" && process.env?.VITE_SUPABASE_URL) ||
  (import.meta.env?.VITE_SUPABASE_URL) ||
  "https://bmloeehiafypotiduton.supabase.co/rest/v1/";

const SUPABASE_PUBLIC_KEY = 
  (typeof process !== "undefined" && process.env?.SUPABASE_ANON_KEY) ||
  (typeof process !== "undefined" && process.env?.VITE_SUPABASE_ANON_KEY) ||
  (import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
  "sb_publishable_rW-id_IsQU1PdjMyEJ7cog_LNhvlW44";

// Sanitize the URL to get the base Supabase domain (removing /rest/v1/)
// This ensures auth requests go to /auth/v1/ instead of /rest/v1/auth/v1/
const BASE_SUPABASE_URL = SUPABASE_URL.replace(/\/rest\/v1\/?$/, "");

export const supabase = createClient(BASE_SUPABASE_URL, SUPABASE_PUBLIC_KEY);

/**
 * Explicit column projection for public customer tracking queries.
 * Excludes internal/private fields such as `notifications` (receiver delivery
 * addresses, internal package dimensions, notification logs), `phone_number`,
 * `id`, and `created_at`.
 */
export const PUBLIC_SHIPMENT_COLUMNS = [
  "tracking_number",
  "reference_number",
  "sender_name",
  "receiver_name",
  "origin_country",
  "destination_country",
  "weight",
  "number_of_packages",
  "service_type",
  "booking_date",
  "expected_delivery_date",
  "shipment_notes",
  "current_milestone_index",
  "milestone_history",
  "is_paused",
  "port_gateway"
].join(", ");

/**
 * Maps a Supabase DB shipment row (snake_case) to the React application's Shipment interface (camelCase).
 * For authenticated admin views only — includes phone_number and notifications.
 */
export const mapDbShipmentToShipment = (dbShipment) => {
  if (!dbShipment) return null;
  return {
    id: dbShipment.id,
    trackingNumber: dbShipment.tracking_number,
    referenceNumber: dbShipment.reference_number,
    senderName: dbShipment.sender_name,
    receiverName: dbShipment.receiver_name,
    phoneNumber: dbShipment.phone_number,
    originCountry: dbShipment.origin_country,
    destinationCountry: dbShipment.destination_country,
    weight: Number(dbShipment.weight),
    numberOfPackages: Number(dbShipment.number_of_packages),
    serviceType: dbShipment.service_type,
    bookingDate: dbShipment.booking_date,
    expectedDeliveryDate: dbShipment.expected_delivery_date,
    shipmentNotes: dbShipment.shipment_notes,
    currentMilestoneIndex: Number(dbShipment.current_milestone_index),
    milestoneHistory: dbShipment.milestone_history || [],
    notifications: dbShipment.notifications || [],
    isPaused: dbShipment.is_paused,
    portGateway: dbShipment.port_gateway || ""
  };
};

/**
 * Maps a DB/realtime shipment payload to a public-safe Shipment object.
 * Always strips `phone_number` and `notifications` so private receiver addresses,
 * phone numbers, and internal package dimensions never enter public UI state.
 */
export const mapDbPublicShipmentToShipment = (dbShipment) => {
  if (!dbShipment) return null;
  return {
    trackingNumber: dbShipment.tracking_number,
    referenceNumber: dbShipment.reference_number,
    senderName: dbShipment.sender_name,
    receiverName: dbShipment.receiver_name,
    phoneNumber: "",
    originCountry: dbShipment.origin_country,
    destinationCountry: dbShipment.destination_country,
    weight: Number(dbShipment.weight),
    numberOfPackages: Number(dbShipment.number_of_packages),
    serviceType: dbShipment.service_type,
    bookingDate: dbShipment.booking_date,
    expectedDeliveryDate: dbShipment.expected_delivery_date,
    shipmentNotes: dbShipment.shipment_notes,
    currentMilestoneIndex: Number(dbShipment.current_milestone_index),
    milestoneHistory: dbShipment.milestone_history || [],
    notifications: [],
    isPaused: dbShipment.is_paused,
    portGateway: dbShipment.port_gateway || ""
  };
};


