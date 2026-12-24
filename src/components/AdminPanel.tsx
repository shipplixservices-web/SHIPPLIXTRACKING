import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Shield, Key, LayoutDashboard, Plus, Eye, Edit2, Trash2, Pause, Play, Download, Search, 
  MapPin, Scale, Package, Calendar, RefreshCw, Send, AlertCircle, AlertTriangle, CheckCircle2, Sliders, Database, Save, LogOut, Truck, Ruler, Plane, Users, ExternalLink, Printer, FileSpreadsheet, FileText, ChevronDown, Eraser, Tag, ClipboardList, UserCheck
} from "lucide-react";
import {
  Shipment,
  MILESTONES,
  DashboardStats,
  LOCAL_DISTRIBUTION_MILESTONE_INDEX,
  INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
  ThirdPartyCarrierName,
  ThirdPartyTrackingInfo,
  ShipmentPackageItem,
  InternationalFlightInfo,
  ReceiverAddressInfo,
  SenderDetailsInfo,
} from "../types.js";
import ShipplixLogo from "./ShipplixLogo.tsx";
import PackageDimensionsCard from "./PackageDimensionsCard.tsx";
import InternationalFlightCard, { SaveInternationalFlightOptions } from "./InternationalFlightCard.tsx";
import ReceiverAddressCard from "./ReceiverAddressCard.tsx";
import ReceiverAddressFields from "./ReceiverAddressFields.tsx";
import SenderDetailsCard from "./SenderDetailsCard.tsx";
import SenderDetailsFields from "./SenderDetailsFields.tsx";
import ShipmentPrintSuite, { PrintSuiteMode } from "./ShipmentPrintSuite.tsx";
import { supabase, mapDbShipmentToShipment } from "../supabaseClient.js";
import {
  exportSelectedShipmentsToCsv,
  exportSelectedShipmentsToXlsx,
  formatSelectionCountLabel,
  getSelectedShipmentsInOrder,
  getSelectionState,
  getShipmentSelectionKey,
} from "../utils/shipmentExport.ts";
import {
  SenderDetailsFormState,
  createEmptySenderDetailsForm,
  getSenderDetails,
  removeSenderDetailsFromNotifications,
  senderDetailsToForm,
  upsertSenderDetailsInNotifications,
  validateSenderDetailsForm,
} from "../utils/senderDetails.ts";
import {
  CARRIER_OPTIONS,
  getDisplayCarrierName,
  getThirdPartyTracking,
  removeThirdPartyTrackingFromHistory,
  sanitizeHttpsUrl,
  upsertThirdPartyTrackingInHistory,
} from "../utils/thirdPartyCarrier.ts";
import {
  PackageDimensionsFormState,
  US_DIM_DIVISOR,
  calculateDimWeightFromForm,
  calculateDraftFormsSummary,
  createEmptyPackageForm,
  formatMeasurement,
  formatShipmentPackagesSummaryBadge,
  getShipmentPackages,
  packagesToFormList,
  removePackageDimensionsFromNotifications,
  upsertShipmentPackagesInNotifications,
  validatePackageFormList,
} from "../utils/packageDimensions.ts";
import {
  formatFlightDate,
  getAirlineTrackingUrl,
  getConsolidatedMawbGroups,
  getDisplayAirlineName,
  getInternationalFlightInfo,
  isFlightInfoPreDepartureOnly,
  removeInternationalFlightFromHistory,
  upsertInternationalFlightInHistory,
} from "../utils/internationalFlight.ts";
import {
  ReceiverAddressFormState,
  createEmptyReceiverAddressForm,
  formatReceiverAddressBadge,
  getReceiverAddress,
  hasAnyAddressInput,
  receiverAddressToForm,
  removeReceiverAddressFromNotifications,
  upsertReceiverAddressInNotifications,
  validateReceiverAddressForm,
} from "../utils/receiverAddress.ts";

interface AdminPanelProps {
  onTrackingRequest: (trackingNumber: string) => void;
}

function getSeedShipments(): Shipment[] {
  const now = new Date("2026-06-27T01:27:36-07:00");
  
  const formatDate = (daysAgo: number, timeStr: string) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return `${d.toISOString().split('T')[0]}T${timeStr}`;
  };

  return [
    {
      trackingNumber: "SPX-20260625-5522",
      referenceNumber: "REF-90823485",
      senderName: "Mrs. Adebayo (Fashion Vendor)",
      receiverName: "Sarah Jenkins",
      phoneNumber: "+1 (415) 555-2671",
      originCountry: "Nigeria",
      destinationCountry: "United States",
      weight: 45.2,
      numberOfPackages: 3,
      serviceType: "Express",
      bookingDate: "2026-06-24",
      expectedDeliveryDate: "2026-06-29",
      shipmentNotes: "High-value African fabrics, hand-crafted designer Ankara gowns. Keep dry.",
      currentMilestoneIndex: 6, // Customs Review
      isPaused: false,
      milestoneHistory: [
        {
          milestoneIndex: 0,
          milestoneName: MILESTONES[0].name,
          description: MILESTONES[0].description,
          timestamp: formatDate(3, "10:42:00")
        },
        {
          milestoneIndex: 2,
          milestoneName: MILESTONES[2].name,
          description: MILESTONES[2].description,
          timestamp: formatDate(3, "14:15:00")
        },
        {
          milestoneIndex: 3,
          milestoneName: MILESTONES[3].name,
          description: MILESTONES[3].description,
          timestamp: formatDate(2, "09:30:00")
        },
        {
          milestoneIndex: 5,
          milestoneName: MILESTONES[5].name,
          description: MILESTONES[5].description,
          timestamp: formatDate(2, "16:45:00")
        },
        {
          milestoneIndex: 6,
          milestoneName: MILESTONES[6].name,
          description: MILESTONES[6].description,
          timestamp: formatDate(1, "11:20:00")
        }
      ],
      notifications: [
        {
          id: "notif-1",
          timestamp: formatDate(3, "10:42:00"),
          type: "email",
          recipient: "shipplixservices@gmail.com",
          milestoneName: "Shipment Received",
          status: "sent"
        },
        {
          id: "notif-2",
          timestamp: formatDate(2, "16:45:00"),
          type: "email",
          recipient: "shipplixservices@gmail.com",
          milestoneName: "Regulatory Inspection",
          status: "sent"
        },
        {
          id: "notif-3",
          timestamp: formatDate(1, "11:20:00"),
          type: "whatsapp",
          recipient: "+1 (415) 555-2671",
          milestoneName: "Customs Review",
          status: "sent"
        }
      ]
    },
    {
      trackingNumber: "SPX-20260620-1080",
      referenceNumber: "REF-29103847",
      senderName: "Emeka O. (Wholesaler)",
      receiverName: "Richard Sterling",
      phoneNumber: "+44 7911 123456",
      originCountry: "Nigeria",
      destinationCountry: "United Kingdom",
      weight: 120.5,
      numberOfPackages: 8,
      serviceType: "Standard",
      bookingDate: "2026-06-20",
      expectedDeliveryDate: "2026-06-26",
      shipmentNotes: "Bulk food items (Garri, Yam flour, Egusi, Spices) for distribution.",
      currentMilestoneIndex: 23, // Delivered
      isPaused: false,
      milestoneHistory: Array.from({ length: 24 }, (_, i) => {
        const daysAgo = 6 - Math.floor(i * 0.25);
        const hour = 9 + (i % 8);
        return {
          milestoneIndex: i,
          milestoneName: MILESTONES[i].name,
          description: MILESTONES[i].description,
          timestamp: formatDate(daysAgo, `${hour.toString().padStart(2, '0')}:15:00`)
        };
      }),
      notifications: [
        {
          id: "notif-delivered-email",
          timestamp: formatDate(1, "15:30:00"),
          type: "email",
          recipient: "shipplixservices@gmail.com",
          milestoneName: "Delivered",
          status: "sent"
        }
      ]
    },
    {
      trackingNumber: "SPX-20260626-3120",
      referenceNumber: "REF-74839210",
      senderName: "Ngozi A. (Retailer)",
      receiverName: "Amina Yusuf",
      phoneNumber: "+1 (647) 555-8392",
      originCountry: "Nigeria",
      destinationCountry: "Canada",
      weight: 12.8,
      numberOfPackages: 1,
      serviceType: "Economy",
      bookingDate: "2026-06-26",
      expectedDeliveryDate: "2026-07-06",
      shipmentNotes: "Organic cosmetics and hair care oils.",
      currentMilestoneIndex: 2, // Shipment Verified
      isPaused: false,
      milestoneHistory: [
        {
          milestoneIndex: 0,
          milestoneName: MILESTONES[0].name,
          description: MILESTONES[0].description,
          timestamp: formatDate(1, "08:15:00")
        },
        {
          milestoneIndex: 2,
          milestoneName: MILESTONES[2].name,
          description: MILESTONES[2].description,
          timestamp: formatDate(0, "15:30:00")
        }
      ],
      notifications: []
    },
    {
      trackingNumber: "SPX-20260623-2990",
      referenceNumber: "REF-43928104",
      senderName: "Chinonso Uzor",
      receiverName: "Michael Chang",
      phoneNumber: "+1 (212) 555-0199",
      originCountry: "Nigeria",
      destinationCountry: "United States",
      weight: 18.0,
      numberOfPackages: 2,
      serviceType: "Express",
      bookingDate: "2026-06-23",
      expectedDeliveryDate: "2026-06-27",
      shipmentNotes: "Hand-carved wooden sculptures and art exhibits.",
      currentMilestoneIndex: 22, // Out for Delivery
      isPaused: false,
      milestoneHistory: Array.from({ length: 23 }, (_, i) => {
        const daysAgo = 4 - Math.floor(i * 0.18);
        const hour = 8 + (i % 9);
        return {
          milestoneIndex: i,
          milestoneName: MILESTONES[i].name,
          description: MILESTONES[i].description,
          timestamp: formatDate(daysAgo, `${hour.toString().padStart(2, '0')}:45:00`)
        };
      }),
      notifications: []
    }
  ];
}

export default function AdminPanel({ onTrackingRequest }: AdminPanelProps) {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [adminUser, setAdminUser] = useState<{ email: string; name: string } | null>(null);

  // Dashboard Data state
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalShipments: 0,
    deliveredShipments: 0,
    inTransit: 0,
    pendingVerification: 0,
    todayBookings: 0
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [systemMessage, setSystemMessage] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
    action?: 'clear-selection';
  } | null>(null);

  // Navigation state inside Admin
  const [activeTab, setActiveTab] = useState<"fleet" | "add" | "update" | "mawb" | "backups">("fleet");

  // Deduplicated consolidated MAWB cargo records derived from active shipments
  const consolidatedMawbGroups = useMemo(
    () => getConsolidatedMawbGroups(shipments),
    [shipments]
  );

  // Selection states (active milestone control shipment)
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);

  // Selective multi-record export & print states (keyed by unique database ID, independent of selectedShipment)
  const [selectedTrackingNumbers, setSelectedTrackingNumbers] = useState<Set<string>>(
    () => new Set()
  );
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printSuiteMode, setPrintSuiteMode] = useState<PrintSuiteMode>("labels");
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const systemMessageTimerRef = useRef<number | null>(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDestination, setFilterDestination] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterService, setFilterService] = useState("");

  // Create Shipment form state
  const [newShipment, setNewShipment] = useState({
    trackingNumber: "",
    referenceNumber: "",
    senderName: "",
    receiverName: "",
    phoneNumber: "",
    originCountry: "Nigeria",
    destinationCountry: "United States",
    weight: "10.0",
    numberOfPackages: "1",
    serviceType: "Express" as "Express" | "Standard" | "Economy",
    bookingDate: new Date().toISOString().split('T')[0],
    expectedDeliveryDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
    shipmentNotes: "",
    portGateway: ""
  });

  // Edit Shipment state (when editing core fields)
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [editPkgForms, setEditPkgForms] = useState<PackageDimensionsFormState[]>(() => [
    createEmptyPackageForm(),
  ]);
  const [editPkgError, setEditPkgError] = useState<string | null>(null);
  const [editPkgCleared, setEditPkgCleared] = useState(false);

  // Receiver Delivery Address state (Create Booking & Quick Edit Modal)
  const [newAddrForm, setNewAddrForm] = useState<ReceiverAddressFormState>(() =>
    createEmptyReceiverAddressForm("United States")
  );
  const [newAddrError, setNewAddrError] = useState<string | null>(null);
  const [editAddrForm, setEditAddrForm] = useState<ReceiverAddressFormState>(() =>
    createEmptyReceiverAddressForm("United States")
  );
  const [editAddrError, setEditAddrError] = useState<string | null>(null);
  const [editAddrCleared, setEditAddrCleared] = useState(false);

  // Sender Contact & Address state (Create Booking & Quick Edit Modal)
  const [newSenderForm, setNewSenderForm] = useState<SenderDetailsFormState>(() =>
    createEmptySenderDetailsForm("Nigeria")
  );
  const [newSenderError, setNewSenderError] = useState<string | null>(null);
  const [editSenderForm, setEditSenderForm] = useState<SenderDetailsFormState>(() =>
    createEmptySenderDetailsForm("Nigeria")
  );
  const [editSenderError, setEditSenderError] = useState<string | null>(null);
  const [editSenderCleared, setEditSenderCleared] = useState(false);

  const openEditShipment = (sh: Shipment) => {
    setEditingShipment(sh);
    const saved = getShipmentPackages(sh.notifications);
    setEditPkgForms(saved.length > 0 ? packagesToFormList(saved) : [createEmptyPackageForm()]);
    setEditPkgError(null);
    setEditPkgCleared(false);
    setEditAddrForm(
      receiverAddressToForm(
        getReceiverAddress(sh.notifications),
        sh.destinationCountry || "United States"
      )
    );
    setEditAddrError(null);
    setEditAddrCleared(false);
    setEditSenderForm(
      senderDetailsToForm(getSenderDetails(sh.notifications), sh.originCountry || "Nigeria")
    );
    setEditSenderError(null);
    setEditSenderCleared(false);
  };

  const closeEditShipment = () => {
    setEditingShipment(null);
    setEditPkgForms([createEmptyPackageForm()]);
    setEditPkgError(null);
    setEditPkgCleared(false);
    setEditAddrForm(createEmptyReceiverAddressForm("United States"));
    setEditAddrError(null);
    setEditAddrCleared(false);
    setEditSenderForm(createEmptySenderDetailsForm("Nigeria"));
    setEditSenderError(null);
    setEditSenderCleared(false);
  };

  // Milestone Update state
  const [milestoneUpdate, setMilestoneUpdate] = useState({
    milestoneIndex: 0,
    customDescription: ""
  });

  // Third-Party Domestic Carrier Handover state (linked to Local Distribution Processing)
  const emptyThirdPartyForm = () => ({
    carrierName: "FedEx" as ThirdPartyCarrierName,
    customCarrierName: "",
    trackingNumber: "",
    handoverDate: new Date().toISOString().split("T")[0],
    handoverNote: "",
    trackingUrl: "",
  });
  const [thirdPartyForm, setThirdPartyForm] = useState(emptyThirdPartyForm);
  const [confirmRemoveCarrier, setConfirmRemoveCarrier] = useState(false);

  const syncThirdPartyFormFromShipment = (sh: Shipment | null) => {
    const existing = sh ? getThirdPartyTracking(sh.milestoneHistory) : null;
    if (existing) {
      setThirdPartyForm({
        carrierName: existing.carrierName,
        customCarrierName: existing.customCarrierName || "",
        trackingNumber: existing.trackingNumber,
        handoverDate: existing.handoverDate || new Date().toISOString().split("T")[0],
        handoverNote: existing.handoverNote || "",
        trackingUrl: existing.trackingUrl || "",
      });
    } else {
      setThirdPartyForm(emptyThirdPartyForm());
    }
    setConfirmRemoveCarrier(false);
  };

  // Generate a random tracking number
  const handleGenerateTracking = () => {
    setNewShipment(prev => {
      const dateStr = (prev.bookingDate || new Date().toISOString().split('T')[0]).replace(/-/g, "");
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      return {
        ...prev,
        trackingNumber: `SPX-${dateStr}-${randomNum}`
      };
    });
  };

  useEffect(() => {
    // Check local storage and Supabase session for pre-existing session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && session.user) {
        setIsAuthenticated(true);
        setAdminUser({
          email: session.user.email || "",
          name: "Shipplix Operations Admin"
        });
      } else {
        const savedSession = localStorage.getItem("shipplix_admin_session");
        if (savedSession) {
          try {
            const parsed = JSON.parse(savedSession);
            setIsAuthenticated(true);
            setAdminUser(parsed.user);
          } catch {
            localStorage.removeItem("shipplix_admin_session");
          }
        }
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchDashboardData();
    }
  }, [isAuthenticated]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Query directly from Supabase
      const { data: dbShipments, error: shipmentsError } = await supabase
        .from("shipments")
        .select("*")
        .order("created_at", { ascending: false });

      if (shipmentsError) {
        throw shipmentsError;
      }

      let mappedShipments = (dbShipments || []).map(mapDbShipmentToShipment);

      // If database is empty, auto-seed it!
      if (mappedShipments.length === 0) {
        console.log("Database is empty. Seeding mock shipments...");
        const seedShipments = getSeedShipments();
        
        const dbSeeds = seedShipments.map(s => ({
          tracking_number: s.trackingNumber,
          reference_number: s.referenceNumber,
          sender_name: s.senderName,
          receiver_name: s.receiverName,
          phone_number: s.phoneNumber,
          origin_country: s.originCountry,
          destination_country: s.destinationCountry,
          weight: s.weight,
          number_of_packages: s.numberOfPackages,
          service_type: s.serviceType,
          booking_date: s.bookingDate,
          expected_delivery_date: s.expectedDeliveryDate,
          shipment_notes: s.shipmentNotes,
          current_milestone_index: s.currentMilestoneIndex,
          milestone_history: s.milestoneHistory,
          notifications: s.notifications,
          is_paused: s.isPaused,
          port_gateway: s.portGateway || ""
        }));

        const { data: seededData, error: seedError } = await supabase
          .from("shipments")
          .insert(dbSeeds)
          .select();

        if (seedError) {
          console.error("Error seeding shipments:", seedError);
        } else if (seededData) {
          mappedShipments = seededData.map(mapDbShipmentToShipment);
          console.log("Seeding successful! Seeded rows:", mappedShipments.length);
          
          // Seed the shipment_events table too for normalization!
          const dbEvents = [];
          for (const s of seededData) {
            const milestoneHistory = s.milestone_history || [];
            for (const h of milestoneHistory) {
              dbEvents.push({
                shipment_id: s.id,
                tracking_number: s.tracking_number,
                milestone_index: h.milestoneIndex,
                milestone_name: h.milestoneName,
                description: h.description,
                timestamp: h.timestamp
              });
            }
          }
          if (dbEvents.length > 0) {
            await supabase.from("shipment_events").insert(dbEvents);
          }
        }
      }

      setShipments(mappedShipments);

      if (mappedShipments.length > 0 && !selectedShipment) {
        setSelectedShipment(mappedShipments[0]);
        setMilestoneUpdate({
          milestoneIndex: mappedShipments[0].currentMilestoneIndex,
          customDescription: MILESTONES[mappedShipments[0].currentMilestoneIndex].description
        });
        syncThirdPartyFormFromShipment(mappedShipments[0]);
      }

      // Calculate stats directly in the frontend
      const totalShipments = mappedShipments.length;
      const deliveredShipments = mappedShipments.filter(s => s.currentMilestoneIndex === 23).length; // Delivered index is 23
      const pendingVerification = mappedShipments.filter(s => s.currentMilestoneIndex === 0).length;
      const inTransit = mappedShipments.filter(s => s.currentMilestoneIndex > 0 && s.currentMilestoneIndex < 23).length;
      
      const todayStr = new Date().toISOString().split('T')[0];
      const todayBookings = mappedShipments.filter(s => s.bookingDate === todayStr).length;

      setStats({
        totalShipments,
        deliveredShipments,
        inTransit,
        pendingVerification,
        todayBookings
      });

    } catch (err: any) {
      console.error("Error fetching dashboard data", err);
      showSystemMessage("error", `Unable to load dashboard fleet: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const showSystemMessage = (
    type: 'success' | 'error' | 'warning',
    text: string,
    action?: 'clear-selection'
  ) => {
    if (systemMessageTimerRef.current !== null) {
      window.clearTimeout(systemMessageTimerRef.current);
    }
    setSystemMessage({ type, text, action });
    systemMessageTimerRef.current = window.setTimeout(() => {
      setSystemMessage(null);
      systemMessageTimerRef.current = null;
    }, action ? 8000 : 5000);
  };

  // Auth handler using Supabase Auth
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        setAuthError(error.message);
      } else if (data && data.user) {
        setIsAuthenticated(true);
        const adminData = {
          email: data.user.email || "",
          name: "Shipplix Operations Admin"
        };
        setAdminUser(adminData);
        localStorage.setItem("shipplix_admin_session", JSON.stringify({
          success: true,
          user: adminData
        }));
      } else {
        setAuthError("Failed to authenticate. Invalid administrator credentials.");
      }
    } catch (err) {
      setAuthError("Failed to authenticate. Connection error.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsAuthenticated(false);
    setAdminUser(null);
    setSelectedTrackingNumbers(new Set());
    setExportMenuOpen(false);
    setPrintPreviewOpen(false);
    localStorage.removeItem("shipplix_admin_session");
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Error signing out from Supabase", err);
    }
  };

  // Create Shipment handler
  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading("create");
    try {
      const trackingNum = newShipment.trackingNumber.trim().toUpperCase();
      if (!trackingNum) {
        showSystemMessage("error", "Tracking number is required.");
        return;
      }

      // Check uniqueness
      const { data: existing, error: checkError } = await supabase
        .from("shipments")
        .select("tracking_number")
        .eq("tracking_number", trackingNum)
        .maybeSingle();

      if (existing) {
        showSystemMessage("error", "A shipment with this tracking number already exists.");
        return;
      }

      // Create initial history entry
      const initialMilestoneIndex = 0; // Shipment Received
      const milestoneName = MILESTONES[initialMilestoneIndex].name;
      const description = MILESTONES[initialMilestoneIndex].description;
      const nowStr = new Date().toISOString();

      const milestoneHistory = [
        {
          milestoneIndex: initialMilestoneIndex,
          milestoneName,
          description,
          timestamp: nowStr
        }
      ];

      const referenceNumber = newShipment.referenceNumber || `REF-${Math.floor(10000000 + Math.random() * 90000000)}`;

      // Validate optional Complete Delivery Address entered during booking
      const addrValidation = validateReceiverAddressForm(newAddrForm, {
        requireAddress: false,
        receiverName: newShipment.receiverName,
        requireReceiverName: true,
      });
      if (!addrValidation.valid) {
        const msg =
          addrValidation.error ||
          "Please complete all required delivery address fields.";
        setNewAddrError(msg);
        showSystemMessage("error", msg);
        return;
      }
      setNewAddrError(null);

      // Validate optional Sender Contact & Address Details entered during booking
      const senderValidation = validateSenderDetailsForm(newSenderForm);
      if (!senderValidation.valid) {
        const msg = senderValidation.error || "Please check sender contact details.";
        setNewSenderError(msg);
        showSystemMessage("error", msg);
        return;
      }
      setNewSenderError(null);

      let initialNotifs: any[] = [
        {
          id: `notif-email-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: nowStr,
          type: "email",
          recipient: "shipplixservices@gmail.com",
          milestoneName,
          status: "sent"
        },
        {
          id: `notif-wa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: nowStr,
          type: "whatsapp",
          recipient: newShipment.phoneNumber || "+234 916 827 3513",
          milestoneName,
          status: "sent"
        }
      ];

      if (!addrValidation.isEmpty && addrValidation.data) {
        initialNotifs = upsertReceiverAddressInNotifications(
          initialNotifs,
          addrValidation.data
        );
      }

      if (!senderValidation.isEmpty && senderValidation.data) {
        initialNotifs = upsertSenderDetailsInNotifications(
          initialNotifs,
          senderValidation.data
        );
      }

      const dbShipment = {
        tracking_number: trackingNum,
        reference_number: referenceNumber,
        sender_name: newShipment.senderName,
        receiver_name: newShipment.receiverName,
        phone_number: newShipment.phoneNumber,
        origin_country: newShipment.originCountry || "Nigeria",
        destination_country: newShipment.destinationCountry,
        weight: parseFloat(newShipment.weight) || 0.1,
        number_of_packages: parseInt(newShipment.numberOfPackages) || 1,
        service_type: newShipment.serviceType || "Express",
        booking_date: newShipment.bookingDate || nowStr.split('T')[0],
        expected_delivery_date: newShipment.expectedDeliveryDate || nowStr.split('T')[0],
        shipment_notes: newShipment.shipmentNotes || "",
        current_milestone_index: initialMilestoneIndex,
        milestone_history: milestoneHistory,
        notifications: initialNotifs,
        is_paused: false,
        port_gateway: newShipment.portGateway || ""
      };

      const { data: insertedData, error: insertError } = await supabase
        .from("shipments")
        .insert([dbShipment])
        .select();

      if (insertError) {
        showSystemMessage("error", insertError.message || "Failed to register shipment.");
        return;
      }

      if (insertedData && insertedData[0]) {
        const mapped = mapDbShipmentToShipment(insertedData[0]);
        if (mapped) {
          // Insert normalized shipment_events table too!
          await supabase.from("shipment_events").insert([{
            shipment_id: insertedData[0].id,
            tracking_number: trackingNum,
            milestone_index: initialMilestoneIndex,
            milestone_name: milestoneName,
            description: description,
            timestamp: nowStr
          }]);

          showSystemMessage("success", `Shipment ${mapped.trackingNumber} registered successfully!`);
        }
      }

      // Reset form
      setNewShipment({
        trackingNumber: "",
        referenceNumber: "",
        senderName: "",
        receiverName: "",
        phoneNumber: "",
        originCountry: "Nigeria",
        destinationCountry: "United States",
        weight: "10.0",
        numberOfPackages: "1",
        serviceType: "Express",
        bookingDate: new Date().toISOString().split('T')[0],
        expectedDeliveryDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
        shipmentNotes: "",
        portGateway: ""
      });
      setNewAddrForm(createEmptyReceiverAddressForm("United States"));
      setNewAddrError(null);
      setNewSenderForm(createEmptySenderDetailsForm("Nigeria"));
      setNewSenderError(null);
      fetchDashboardData();
      setActiveTab("fleet");
    } catch (err: any) {
      console.error("Exception during shipment registration:", err);
      showSystemMessage("error", `Network failure registering shipment: ${err?.message || err}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Edit core fields handler
  const handleUpdateCoreShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShipment) return;

    const pkgValidation = validatePackageFormList(editPkgForms);
    if (!pkgValidation.valid) {
      const msg =
        pkgValidation.error ||
        "Please enter valid positive numbers for package dimensions and gross weight.";
      setEditPkgError(msg);
      showSystemMessage("error", msg);
      return;
    }
    setEditPkgError(null);

    const existingPackages = getShipmentPackages(editingShipment.notifications);
    let updatedNotifications = editingShipment.notifications || [];
    if (!pkgValidation.isEmpty && pkgValidation.packages.length > 0) {
      updatedNotifications = upsertShipmentPackagesInNotifications(
        updatedNotifications,
        pkgValidation.packages
      );
    } else if (pkgValidation.isEmpty && (editPkgCleared || existingPackages.length > 0)) {
      updatedNotifications = removePackageDimensionsFromNotifications(
        updatedNotifications
      );
    }

    // Validate optional Complete Delivery Address in Quick Edit modal
    const addrValidation = validateReceiverAddressForm(editAddrForm, {
      requireAddress: false,
      receiverName: editingShipment.receiverName,
      requireReceiverName: true,
    });
    if (!addrValidation.valid) {
      const msg =
        addrValidation.error ||
        "Please complete all required delivery address fields.";
      setEditAddrError(msg);
      showSystemMessage("error", msg);
      return;
    }
    setEditAddrError(null);

    const existingAddr = getReceiverAddress(editingShipment.notifications);
    if (!addrValidation.isEmpty && addrValidation.data) {
      updatedNotifications = upsertReceiverAddressInNotifications(
        updatedNotifications,
        addrValidation.data
      );
    } else if (addrValidation.isEmpty && (editAddrCleared || Boolean(existingAddr))) {
      updatedNotifications = removeReceiverAddressFromNotifications(
        updatedNotifications
      );
    }

    // Validate optional Sender Contact & Address Details in Quick Edit modal
    const senderValidation = validateSenderDetailsForm(editSenderForm);
    if (!senderValidation.valid) {
      const msg = senderValidation.error || "Please check sender contact details.";
      setEditSenderError(msg);
      showSystemMessage("error", msg);
      return;
    }
    setEditSenderError(null);

    const existingSender = getSenderDetails(editingShipment.notifications);
    if (!senderValidation.isEmpty && senderValidation.data) {
      updatedNotifications = upsertSenderDetailsInNotifications(
        updatedNotifications,
        senderValidation.data
      );
    } else if (senderValidation.isEmpty && (editSenderCleared || Boolean(existingSender))) {
      updatedNotifications = removeSenderDetailsFromNotifications(
        updatedNotifications
      );
    }

    setActionLoading("edit");
    try {
      const { data, error } = await supabase
        .from("shipments")
        .update({
          sender_name: editingShipment.senderName,
          receiver_name: editingShipment.receiverName,
          phone_number: editingShipment.phoneNumber,
          origin_country: editingShipment.originCountry,
          destination_country: editingShipment.destinationCountry,
          weight: parseFloat(String(editingShipment.weight)) || 0.1,
          number_of_packages: parseInt(String(editingShipment.numberOfPackages)) || 1,
          service_type: editingShipment.serviceType,
          booking_date: editingShipment.bookingDate,
          expected_delivery_date: editingShipment.expectedDeliveryDate,
          shipment_notes: editingShipment.shipmentNotes,
          port_gateway: editingShipment.portGateway,
          notifications: updatedNotifications
        })
        .eq("tracking_number", editingShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Update failed.");
        return;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        showSystemMessage("success", `Shipment details updated successfully!`);
        closeEditShipment();
        if (selectedShipment && selectedShipment.trackingNumber === mapped!.trackingNumber) {
          setSelectedShipment(mapped);
        }
        fetchDashboardData();
      }
    } catch (err) {
      showSystemMessage("error", "Network error updating details.");
    } finally {
      setActionLoading(null);
    }
  };

  // Milestone transition handler
  const handleUpdateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShipment) return;
    setActionLoading("milestone");

    try {
      const parsedIndex = parseInt(String(milestoneUpdate.milestoneIndex));
      if (parsedIndex < 0 || parsedIndex >= MILESTONES.length) {
        showSystemMessage("error", "Invalid milestone index.");
        return;
      }

      const milestoneName = MILESTONES[parsedIndex].name;
      const description = milestoneUpdate.customDescription || MILESTONES[parsedIndex].description;
      const timestamp = new Date().toISOString();

      const existingHistory = [...(selectedShipment.milestoneHistory || [])];
      const historyIndex = existingHistory.findIndex(h => h.milestoneIndex === parsedIndex);
      const existingEntry = historyIndex !== -1 ? existingHistory[historyIndex] : undefined;

      // Preserve or attach third-party carrier handover data on Local Distribution Processing (index 20)
      let thirdPartyToKeep: ThirdPartyTrackingInfo | undefined = existingEntry?.thirdPartyTracking;
      if (parsedIndex === LOCAL_DISTRIBUTION_MILESTONE_INDEX) {
        const trimmedCarrierTracking = thirdPartyForm.trackingNumber.trim();
        if (trimmedCarrierTracking) {
          if (
            thirdPartyForm.carrierName === "Other" &&
            thirdPartyForm.trackingUrl.trim() &&
            !sanitizeHttpsUrl(thirdPartyForm.trackingUrl)
          ) {
            showSystemMessage("error", "Custom tracking URL must start with https://");
            return;
          }
          thirdPartyToKeep = {
            carrierName: thirdPartyForm.carrierName,
            trackingNumber: trimmedCarrierTracking,
            handoverDate: thirdPartyForm.handoverDate || new Date().toISOString().split("T")[0],
            updatedAt: timestamp,
            ...(thirdPartyForm.carrierName === "Other" && thirdPartyForm.customCarrierName.trim()
              ? { customCarrierName: thirdPartyForm.customCarrierName.trim() }
              : {}),
            ...(thirdPartyForm.handoverNote.trim()
              ? { handoverNote: thirdPartyForm.handoverNote.trim() }
              : {}),
            ...(thirdPartyForm.carrierName === "Other" && sanitizeHttpsUrl(thirdPartyForm.trackingUrl)
              ? { trackingUrl: sanitizeHttpsUrl(thirdPartyForm.trackingUrl)! }
              : {}),
          };
        }
      }

      // Preserve & confirm international flight info when dispatching International Departure (index 13)
      let flightInfoToKeep: InternationalFlightInfo | undefined = existingEntry?.internationalFlight;
      if (parsedIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX && flightInfoToKeep) {
        flightInfoToKeep = {
          ...flightInfoToKeep,
          departureConfirmed: true,
          actualDepartureDate:
            flightInfoToKeep.actualDepartureDate?.trim() ||
            new Date().toISOString().split("T")[0],
          updatedAt: timestamp,
        };
      }

      const newHistoryEntry = {
        milestoneIndex: parsedIndex,
        milestoneName,
        description,
        timestamp,
        ...(thirdPartyToKeep ? { thirdPartyTracking: thirdPartyToKeep } : {}),
        ...(flightInfoToKeep ? { internationalFlight: flightInfoToKeep } : {}),
      };

      if (historyIndex !== -1) {
        existingHistory[historyIndex] = newHistoryEntry;
      } else {
        existingHistory.push(newHistoryEntry);
      }
      existingHistory.sort((a, b) => a.milestoneIndex - b.milestoneIndex);

      const newNotifs = [
        {
          id: `notif-email-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp,
          type: "email",
          recipient: "shipplixservices@gmail.com",
          milestoneName,
          status: "sent"
        },
        {
          id: `notif-wa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp,
          type: "whatsapp",
          recipient: selectedShipment.phoneNumber || "+234 916 827 3513",
          milestoneName,
          status: "sent"
        }
      ];
      const updatedNotifications = [...(selectedShipment.notifications || []), ...newNotifs];

      const { data, error } = await supabase
        .from("shipments")
        .update({
          current_milestone_index: parsedIndex,
          milestone_history: existingHistory,
          notifications: updatedNotifications
        })
        .eq("tracking_number", selectedShipment.trackingNumber.toUpperCase())
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to transition milestone.");
        return;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        
        // Create event in shipment_events
        await supabase.from("shipment_events").insert([{
          shipment_id: data[0].id,
          tracking_number: selectedShipment.trackingNumber.toUpperCase(),
          milestone_index: parsedIndex,
          milestone_name: milestoneName,
          description: description,
          timestamp: timestamp
        }]);

        showSystemMessage("success", `Transit stage advanced for ${selectedShipment.trackingNumber}! Notifications simulated successfully.`);
        setSelectedShipment(mapped);
        syncThirdPartyFormFromShipment(mapped);
        fetchDashboardData();
      }
    } catch (err) {
      showSystemMessage("error", "Network error during stage advancement.");
    } finally {
      setActionLoading(null);
    }
  };

  // Save or update internal admin-only package / carton details (supports multiple boxes under one AWB)
  // WITHOUT modifying original shipment weight (KG), milestones, or public tracking data
  const handleSavePackages = async (packages: ShipmentPackageItem[]): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("pkg-save");
    try {
      const hadExisting = getShipmentPackages(selectedShipment.notifications).length > 0;
      const updatedNotifications = upsertShipmentPackagesInNotifications(
        selectedShipment.notifications,
        packages
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ notifications: updatedNotifications })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to save package measurements.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage(
          "success",
          hadExisting
            ? `Saved ${packages.length} ${packages.length === 1 ? "package" : "packages"} for ${selectedShipment.trackingNumber}.`
            : `Added ${packages.length} ${packages.length === 1 ? "package" : "packages"} to ${selectedShipment.trackingNumber}.`
        );
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error saving package measurements.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Remove internal admin-only package dimensions & weight WITHOUT affecting notifications or milestones
  const handleRemovePackageDimensions = async (): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("pkg-remove");
    try {
      const updatedNotifications = removePackageDimensionsFromNotifications(
        selectedShipment.notifications
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ notifications: updatedNotifications })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to remove package measurements.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage("success", `Package measurements removed from ${selectedShipment.trackingNumber}.`);
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error removing package measurements.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Save or update private admin-only receiver delivery address (plus receiver name & phone)
  const handleSaveReceiverAddress = async (payload: {
    receiverName: string;
    phoneNumber: string;
    address: ReceiverAddressInfo;
  }): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("addr-save");
    try {
      const hadExisting = Boolean(getReceiverAddress(selectedShipment.notifications));
      const updatedNotifications = upsertReceiverAddressInNotifications(
        selectedShipment.notifications,
        payload.address
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({
          receiver_name: payload.receiverName,
          phone_number: payload.phoneNumber,
          notifications: updatedNotifications,
        })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to save delivery address.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage(
          "success",
          hadExisting
            ? `Delivery address updated for ${selectedShipment.trackingNumber}.`
            : `Delivery address saved for ${selectedShipment.trackingNumber}.`
        );
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error saving delivery address.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Remove private admin-only receiver delivery address WITHOUT affecting customer record or milestones
  const handleRemoveReceiverAddress = async (): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("addr-remove");
    try {
      const updatedNotifications = removeReceiverAddressFromNotifications(
        selectedShipment.notifications
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ notifications: updatedNotifications })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to remove delivery address.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage("success", `Delivery address removed from ${selectedShipment.trackingNumber}.`);
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error removing delivery address.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Save or update private admin-only sender contact & address details inside notifications JSONB
  const handleSaveSenderDetails = async (details: SenderDetailsInfo): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("sender-save");
    try {
      const hadExisting = Boolean(getSenderDetails(selectedShipment.notifications));
      const updatedNotifications = upsertSenderDetailsInNotifications(
        selectedShipment.notifications,
        details
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ notifications: updatedNotifications })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to save sender details.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage(
          "success",
          hadExisting
            ? `Sender details updated for ${selectedShipment.trackingNumber}.`
            : `Sender details saved for ${selectedShipment.trackingNumber}.`
        );
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error saving sender details.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveSenderDetails = async (): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("sender-remove");
    try {
      const updatedNotifications = removeSenderDetailsFromNotifications(
        selectedShipment.notifications
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ notifications: updatedNotifications })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to remove sender details.");
        return false;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        showSystemMessage("success", `Sender details removed from ${selectedShipment.trackingNumber}.`);
        fetchDashboardData();
        return true;
      }
      return false;
    } catch {
      showSystemMessage("error", "Network error removing sender details.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Save or update international airline & MAWB details (optionally across multiple consolidated AWBs)
  // WITHOUT automatically changing any Shipplix milestone status
  const handleSaveInternationalFlight = async (
    info: InternationalFlightInfo,
    options: SaveInternationalFlightOptions
  ): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("flight-save");
    try {
      const uniqueTargets = Array.from(
        new Set([selectedShipment.trackingNumber, ...options.targetTrackingNumbers])
      );

      let latestSelectedMapped: Shipment | null = null;
      let successCount = 0;
      const failedTargets: string[] = [];

      for (const trackingNumber of uniqueTargets) {
        const targetShipment =
          trackingNumber === selectedShipment.trackingNumber
            ? selectedShipment
            : shipments.find((s) => s.trackingNumber === trackingNumber);
        if (!targetShipment) continue;

        const updatedHistory = upsertInternationalFlightInHistory(
          targetShipment.milestoneHistory,
          info,
          targetShipment.currentMilestoneIndex
        );

        const { data, error } = await supabase
          .from("shipments")
          .update({ milestone_history: updatedHistory })
          .eq("tracking_number", targetShipment.trackingNumber)
          .select();

        if (error || !data || !data[0]) {
          failedTargets.push(targetShipment.trackingNumber);
          continue;
        }

        successCount += 1;
        if (targetShipment.trackingNumber === selectedShipment.trackingNumber) {
          latestSelectedMapped = mapDbShipmentToShipment(data[0]);
        }
      }

      if (latestSelectedMapped) {
        setSelectedShipment(latestSelectedMapped);
      }

      if (successCount > 0) {
        fetchDashboardData();
      }

      if (failedTargets.length > 0) {
        showSystemMessage(
          "error",
          `Saved on ${successCount} AWB(s), failed on: ${failedTargets.join(", ")}.`
        );
        return successCount > 0;
      }

      showSystemMessage(
        "success",
        successCount > 1
          ? `Airline & MAWB (${info.mawbNumber}) saved and linked across ${successCount} consolidated Shipplix AWBs.`
          : `Airline & MAWB details saved for ${selectedShipment.trackingNumber}.`
      );
      return true;
    } catch {
      showSystemMessage("error", "Network error saving international airline details.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Remove international airline & MAWB details from active shipment (or all linked AWBs if chosen)
  const handleRemoveInternationalFlight = async (
    removeFromAllLinked: boolean,
    linkedTrackingNumbers: string[]
  ): Promise<boolean> => {
    if (!selectedShipment) return false;
    setActionLoading("flight-remove");
    try {
      const targets = removeFromAllLinked
        ? Array.from(new Set([selectedShipment.trackingNumber, ...linkedTrackingNumbers]))
        : [selectedShipment.trackingNumber];

      let latestSelectedMapped: Shipment | null = null;
      let removedCount = 0;

      for (const trackingNumber of targets) {
        const targetShipment =
          trackingNumber === selectedShipment.trackingNumber
            ? selectedShipment
            : shipments.find((s) => s.trackingNumber === trackingNumber);
        if (!targetShipment) continue;

        const updatedHistory = removeInternationalFlightFromHistory(
          targetShipment.milestoneHistory
        );

        const { data, error } = await supabase
          .from("shipments")
          .update({ milestone_history: updatedHistory })
          .eq("tracking_number", targetShipment.trackingNumber)
          .select();

        if (!error && data && data[0]) {
          removedCount += 1;
          if (targetShipment.trackingNumber === selectedShipment.trackingNumber) {
            latestSelectedMapped = mapDbShipmentToShipment(data[0]);
          }
        }
      }

      if (latestSelectedMapped) {
        setSelectedShipment(latestSelectedMapped);
      }

      if (removedCount > 0) {
        fetchDashboardData();
        showSystemMessage(
          "success",
          removedCount > 1
            ? `Airline & MAWB info removed from ${removedCount} linked shipments.`
            : `Airline & MAWB info removed from ${selectedShipment.trackingNumber}.`
        );
        return true;
      }

      showSystemMessage("error", "Failed to remove airline information.");
      return false;
    } catch {
      showSystemMessage("error", "Network error removing airline details.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Save or update third-party carrier handover info WITHOUT changing the Shipplix milestone status
  const handleSaveThirdPartyTracking = async () => {
    if (!selectedShipment) return;
    const trimmedTracking = thirdPartyForm.trackingNumber.trim();
    if (!trimmedTracking) {
      showSystemMessage("error", "Please enter the third-party carrier tracking number.");
      return;
    }
    if (!thirdPartyForm.handoverDate.trim()) {
      showSystemMessage("error", "Please select the handover date.");
      return;
    }
    if (
      thirdPartyForm.carrierName === "Other" &&
      thirdPartyForm.trackingUrl.trim() &&
      !sanitizeHttpsUrl(thirdPartyForm.trackingUrl)
    ) {
      showSystemMessage("error", "Custom tracking URL must start with https://");
      return;
    }

    setActionLoading("carrier-save");
    try {
      const hadExisting = Boolean(getThirdPartyTracking(selectedShipment.milestoneHistory));
      const updatedHistory = upsertThirdPartyTrackingInHistory(
        selectedShipment.milestoneHistory,
        {
          carrierName: thirdPartyForm.carrierName,
          customCarrierName: thirdPartyForm.customCarrierName,
          trackingNumber: trimmedTracking,
          handoverDate: thirdPartyForm.handoverDate,
          handoverNote: thirdPartyForm.handoverNote,
          trackingUrl: thirdPartyForm.trackingUrl,
        }
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ milestone_history: updatedHistory })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to save carrier handover information.");
        return;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        syncThirdPartyFormFromShipment(mapped);
        showSystemMessage(
          "success",
          hadExisting
            ? `Carrier handover info updated for ${selectedShipment.trackingNumber}.`
            : `Carrier handover info saved for ${selectedShipment.trackingNumber}.`
        );
        fetchDashboardData();
      }
    } catch {
      showSystemMessage("error", "Network error saving carrier handover information.");
    } finally {
      setActionLoading(null);
    }
  };

  // Remove third-party carrier handover info WITHOUT changing the Shipplix milestone status
  const handleRemoveThirdPartyTracking = async () => {
    if (!selectedShipment) return;
    setActionLoading("carrier-remove");
    try {
      const updatedHistory = removeThirdPartyTrackingFromHistory(
        selectedShipment.milestoneHistory
      );

      const { data, error } = await supabase
        .from("shipments")
        .update({ milestone_history: updatedHistory })
        .eq("tracking_number", selectedShipment.trackingNumber)
        .select();

      if (error) {
        showSystemMessage("error", error.message || "Failed to remove carrier handover information.");
        return;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        setSelectedShipment(mapped);
        syncThirdPartyFormFromShipment(mapped);
        showSystemMessage("success", `Carrier handover info removed from ${selectedShipment.trackingNumber}.`);
        fetchDashboardData();
      }
    } catch {
      showSystemMessage("error", "Network error removing carrier handover information.");
    } finally {
      setActionLoading(null);
    }
  };

  // Delete handler
  const handleDeleteShipment = async (trackingNumber: string) => {
    if (!confirm(`Are you absolutely sure you want to delete shipment ${trackingNumber}? This action is permanent.`)) {
      return;
    }
    setActionLoading(`delete-${trackingNumber}`);
    try {
      const { error } = await supabase
        .from("shipments")
        .delete()
        .eq("tracking_number", trackingNumber.toUpperCase());

      if (error) {
        showSystemMessage("error", error.message || "Delete request failed.");
        return;
      }

      showSystemMessage("success", `Shipment ${trackingNumber} has been deleted.`);
      if (selectedShipment?.trackingNumber === trackingNumber) {
        setSelectedShipment(null);
      }
      const deletedShipment = shipments.find((s) => s.trackingNumber === trackingNumber);
      const deletedKey = deletedShipment ? getShipmentSelectionKey(deletedShipment) : `trk:${trackingNumber}`;
      setSelectedTrackingNumbers((prev) => {
        if (!prev.has(deletedKey)) return prev;
        const next = new Set(prev);
        next.delete(deletedKey);
        return next;
      });
      fetchDashboardData();
    } catch (err) {
      showSystemMessage("error", "Network error deleting shipment.");
    } finally {
      setActionLoading(null);
    }
  };

  // Hold / Resume Handlers
  const handlePauseToggle = async (shipmentToToggle: Shipment) => {
    const isHold = !shipmentToToggle.isPaused;
    setActionLoading(`pause-${shipmentToToggle.trackingNumber}`);

    try {
      const { data, error } = await supabase
        .from("shipments")
        .update({ is_paused: isHold })
        .eq("tracking_number", shipmentToToggle.trackingNumber.toUpperCase())
        .select();

      if (error) {
        showSystemMessage("error", "Failed to toggle pause status.");
        return;
      }

      if (data && data[0]) {
        const mapped = mapDbShipmentToShipment(data[0]);
        showSystemMessage("success", `Shipment status updated to ${isHold ? "ON HOLD" : "ACTIVE TRANSIT"}.`);
        if (selectedShipment?.trackingNumber === shipmentToToggle.trackingNumber) {
          setSelectedShipment(mapped);
        }
        fetchDashboardData();
      }
    } catch (err) {
      showSystemMessage("error", "Connection failed toggling pause.");
    } finally {
      setActionLoading(null);
    }
  };

  // Trigger manual backup
  const handleTriggerBackup = async () => {
    setActionLoading("backup");
    try {
      const response = await fetch("/api/backup", { method: "POST" });
      const data = await response.json();

      if (data.success) {
        showSystemMessage("success", `Encrypted data backup completed. Logged to system server as: ${data.backupFile}`);
      } else {
        showSystemMessage("error", "Backup routine failed.");
      }
    } catch (err) {
      showSystemMessage("error", "Network timeout executing backup.");
    } finally {
      setActionLoading(null);
    }
  };

  // Export to Excel / CSV format
  const handleExportCSV = () => {
    if (shipments.length === 0) return;

    // Create CSV content headers
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Tracking Number,Reference Number,Sender Name,Receiver Name,Phone Number,Origin,Destination,Weight (KG),Packages,Service Type,Booking Date,Expected Delivery Date,Notes,Paused,Current Milestone\n";

    // Loop through shipments
    shipments.forEach(s => {
      const row = [
        s.trackingNumber,
        s.referenceNumber,
        `"${s.senderName.replace(/"/g, '""')}"`,
        `"${s.receiverName.replace(/"/g, '""')}"`,
        `"${s.phoneNumber || ''}"`,
        s.originCountry,
        s.destinationCountry,
        s.weight,
        s.numberOfPackages,
        s.serviceType,
        s.bookingDate,
        s.expectedDeliveryDate,
        `"${(s.shipmentNotes || '').replace(/"/g, '""')}"`,
        s.isPaused ? "YES" : "NO",
        `"${MILESTONES[s.currentMilestoneIndex].name}"`
      ].join(",");
      csvContent += row + "\n";
    });

    // Download flow
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SHIPPLIX_CARGO_FLEET_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showSystemMessage("success", "Exported database successfully. Ready for Microsoft Excel.");
  };

  // Set the shipment for milestone updating console
  const selectForMilestoneUpdate = (sh: Shipment, initialIndex?: number) => {
    const targetIdx = typeof initialIndex === "number" ? initialIndex : sh.currentMilestoneIndex;
    setSelectedShipment(sh);
    setMilestoneUpdate({
      milestoneIndex: targetIdx,
      customDescription: MILESTONES[targetIdx].description
    });
    syncThirdPartyFormFromShipment(sh);
    setActiveTab("update");
  };

  // Filter & Search matching
  const filteredShipments = shipments.filter(s => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = 
      s.trackingNumber.toLowerCase().includes(query) ||
      s.referenceNumber.toLowerCase().includes(query) ||
      s.senderName.toLowerCase().includes(query) ||
      s.receiverName.toLowerCase().includes(query);
      
    const matchesDest = filterDestination ? s.destinationCountry.toLowerCase() === filterDestination.toLowerCase() : true;
    const matchesService = filterService ? s.serviceType.toLowerCase() === filterService.toLowerCase() : true;
    
    // Status matching (Delivered index is 23, On Hold checks boolean, In Transit is anything between 1 and 22)
    let matchesStatus = true;
    if (filterStatus) {
      if (filterStatus === "paused") matchesStatus = s.isPaused;
      else if (filterStatus === "delivered") matchesStatus = s.currentMilestoneIndex === 23;
      else if (filterStatus === "transit") matchesStatus = s.currentMilestoneIndex > 0 && s.currentMilestoneIndex < 23 && !s.isPaused;
      else if (filterStatus === "pending") matchesStatus = s.currentMilestoneIndex === 0;
    }

    return matchesSearch && matchesDest && matchesService && matchesStatus;
  });

  // Selective multi-record export & print derived state (keyed by DB primary key)
  const visibleSelectionKeys = filteredShipments.map((s) => getShipmentSelectionKey(s));
  const selectionState = getSelectionState(visibleSelectionKeys, selectedTrackingNumbers);
  const selectedRecordsForExport = useMemo(
    () => getSelectedShipmentsInOrder(shipments, selectedTrackingNumbers),
    [shipments, selectedTrackingNumbers]
  );

  // Keep Select All checkbox indeterminate state synced
  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = selectionState.someVisibleSelected;
    }
  }, [selectionState.someVisibleSelected, selectionState.allVisibleSelected, activeTab]);

  // Close Export Selected dropdown on outside click or Escape key
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  // Prune selection keys only if a shipment no longer exists after reload
  useEffect(() => {
    if (loading || shipments.length === 0) return;
    const validKeys = new Set(shipments.map((s) => getShipmentSelectionKey(s)));
    setSelectedTrackingNumbers((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((key) => {
        if (validKeys.has(key)) {
          next.add(key);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [shipments, loading]);

  const toggleShipmentSelection = (shipment: Shipment) => {
    const key = getShipmentSelectionKey(shipment);
    setSelectedTrackingNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (visibleSelectionKeys.length === 0) return;
    setSelectedTrackingNumbers((prev) => {
      const next = new Set(prev);
      if (selectionState.allVisibleSelected) {
        for (const key of visibleSelectionKeys) {
          next.delete(key);
        }
      } else {
        for (const key of visibleSelectionKeys) {
          next.add(key);
        }
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedTrackingNumbers(new Set());
    setExportMenuOpen(false);
  };

  const handleToggleExportMenu = () => {
    if (!isAuthenticated) {
      showSystemMessage("error", "Administrator authentication required to export shipment data.");
      return;
    }
    if (selectedRecordsForExport.length === 0) {
      setExportMenuOpen(false);
      showSystemMessage(
        "warning",
        "No shipments selected. Select one or more shipment checkboxes before exporting."
      );
      return;
    }
    setExportMenuOpen((prev) => !prev);
  };

  const handleExportSelectedFormat = (format: "csv" | "xlsx") => {
    if (!isAuthenticated) {
      showSystemMessage("error", "Administrator authentication required to export shipment data.");
      return;
    }
    const records = getSelectedShipmentsInOrder(shipments, selectedTrackingNumbers);
    if (records.length === 0) {
      setExportMenuOpen(false);
      showSystemMessage(
        "warning",
        "No shipments selected. Select one or more shipment checkboxes before exporting."
      );
      return;
    }
    try {
      const count = records.length;
      const label = count === 1 ? "1 selected shipment" : `${count} selected shipments`;
      if (format === "csv") {
        exportSelectedShipmentsToCsv(records);
        showSystemMessage("success", `Exported ${label} to CSV.`, "clear-selection");
      } else {
        exportSelectedShipmentsToXlsx(records);
        showSystemMessage("success", `Exported ${label} to Excel (.xlsx).`, "clear-selection");
      }
      setExportMenuOpen(false);
    } catch (err: any) {
      showSystemMessage("error", err?.message || "Failed to export selected shipments.");
    }
  };

  const handleOpenPrintSuite = (mode: PrintSuiteMode) => {
    if (!isAuthenticated) {
      showSystemMessage("error", "Administrator authentication required to print shipment records.");
      return;
    }
    if (selectedRecordsForExport.length === 0) {
      showSystemMessage(
        "warning",
        "No shipments selected. Select one or more shipment checkboxes before printing."
      );
      return;
    }
    setExportMenuOpen(false);
    setPrintSuiteMode(mode);
    setPrintPreviewOpen(true);
  };

  // Unique list of destinations in DB for filter
  const uniqueDestinations = Array.from(new Set(shipments.map(s => s.destinationCountry)));

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto my-12 animate-[fadeIn_0.3s_ease-out]">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden">
          {/* Brand header banner */}
          <div className="bg-[#032B73] text-white p-6 text-center border-b-4 border-[#FFD700] flex flex-col items-center">
            <ShipplixLogo variant="banner" textColor="text-white" className="mb-2" />
            <h2 className="text-sm font-black tracking-widest uppercase text-[#FFD700] mt-3">SECURED LOGISTICS CONSOLE</h2>
            <p className="text-[10px] text-blue-200 uppercase tracking-wider mt-0.5">Authorized Administrative Access Only</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
            {authError && (
              <div className="bg-red-50 border-l-4 border-red-500 rounded p-3 text-xs text-red-700 flex items-start space-x-2">
                <AlertCircle className="h-4.5 w-4.5 text-red-500 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Administrator Email Address</label>
              <input
                id="admin-email-input"
                type="text"
                placeholder="e.g. shipplixservices@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Administrative Password</label>
              <input
                id="admin-password-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            <button
              id="admin-login-submit"
              type="submit"
              disabled={authLoading}
              className="w-full bg-[#032B73] text-[#FFD700] hover:bg-blue-900 active:scale-98 transition-all font-black text-sm py-3 rounded-lg flex items-center justify-center space-x-2 shadow"
            >
              {authLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Key className="h-4 w-4" />
                  <span>Authenticate Admin</span>
                </>
              )}
            </button>

            {/* Secure Admin Note */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 text-[11px] text-slate-600 space-y-1 leading-normal font-mono mt-4">
              <span className="font-bold uppercase block text-slate-800 flex items-center">
                <span className="h-1.5 w-1.5 rounded-full bg-[#032B73] mr-2 animate-pulse" />
                SECURE ACCESS REQUIRED
              </span>
              <span>Authorized personnel only. Please input your secure administrator username/email and credentials to log in.</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-[fadeIn_0.3s_ease-out]">
      
      {/* Admin Title Info bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-bold text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-100 uppercase tracking-widest font-mono">
            SHIPP-CONSOLE LIVE PORTAL
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[#032B73]">
            Logistics Command Center
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Signed in as: <strong className="text-gray-700">{adminUser?.email}</strong>
          </p>
        </div>

        <button
          id="admin-logout-btn"
          onClick={handleLogout}
          className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out Session</span>
        </button>
      </div>

      {/* System Toast Alerts */}
      {systemMessage && (
        <div
          role={systemMessage.type === "success" ? "status" : "alert"}
          className={`print:hidden fixed bottom-4 right-4 z-50 p-4 rounded-xl shadow-xl flex flex-wrap items-center gap-3 border max-w-md ${
            systemMessage.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : systemMessage.type === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-300"
              : "bg-red-50 text-red-900 border-red-200"
          }`}
        >
          {systemMessage.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : systemMessage.type === "warning" ? (
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          )}
          <span className="text-xs font-semibold font-mono leading-snug">{systemMessage.text}</span>
          {systemMessage.action === "clear-selection" && selectedTrackingNumbers.size > 0 && (
            <button
              type="button"
              onClick={() => {
                handleClearSelection();
                setSystemMessage(null);
              }}
              className="ml-auto bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors shrink-0"
            >
              Clear Selection
            </button>
          )}
        </div>
      )}

      {/* Overview Statistics widgets */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
          <span className="text-[10px] text-gray-400 font-mono block uppercase">Total Shipments</span>
          <p className="text-2xl sm:text-3xl font-black text-[#032B73] font-mono">
            {loading ? "..." : stats.totalShipments}
          </p>
          <div className="h-1 w-full bg-blue-100 rounded-full">
            <div className="h-full bg-[#032B73] rounded-full" style={{ width: '100%' }} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
          <span className="text-[10px] text-gray-400 font-mono block uppercase">Delivered</span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono">
            {loading ? "..." : stats.deliveredShipments}
          </p>
          <div className="h-1 w-full bg-emerald-100 rounded-full">
            <div 
              className="h-full bg-emerald-500 rounded-full" 
              style={{ width: `${stats.totalShipments > 0 ? (stats.deliveredShipments / stats.totalShipments) * 100 : 0}%` }} 
            />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
          <span className="text-[10px] text-gray-400 font-mono block uppercase">In Transit</span>
          <p className="text-2xl sm:text-3xl font-black text-blue-600 font-mono">
            {loading ? "..." : stats.inTransit}
          </p>
          <div className="h-1 w-full bg-blue-50 rounded-full">
            <div 
              className="h-full bg-blue-500 rounded-full" 
              style={{ width: `${stats.totalShipments > 0 ? (stats.inTransit / stats.totalShipments) * 100 : 0}%` }} 
            />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
          <span className="text-[10px] text-gray-400 font-mono block uppercase">Pending Verify</span>
          <p className="text-2xl sm:text-3xl font-black text-amber-500 font-mono">
            {loading ? "..." : stats.pendingVerification}
          </p>
          <div className="h-1 w-full bg-amber-100 rounded-full">
            <div 
              className="h-full bg-amber-400 rounded-full" 
              style={{ width: `${stats.totalShipments > 0 ? (stats.pendingVerification / stats.totalShipments) * 100 : 0}%` }} 
            />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs col-span-2 md:col-span-1 space-y-2">
          <span className="text-[10px] text-gray-400 font-mono block uppercase">Today's Bookings</span>
          <p className="text-2xl sm:text-3xl font-black text-purple-600 font-mono">
            {loading ? "..." : stats.todayBookings}
          </p>
          <div className="h-1 w-full bg-purple-100 rounded-full">
            <div className="h-full bg-purple-500 rounded-full" style={{ width: '40%' }} />
          </div>
        </div>

      </div>

      {/* Tab Navigation links */}
      <div className="flex border-b border-gray-200 overflow-x-auto pb-px">
        <button
          id="tab-fleet"
          onClick={() => setActiveTab("fleet")}
          className={`flex items-center space-x-2 py-3 px-5 border-b-2 font-bold text-xs sm:text-sm tracking-wide shrink-0 transition-all ${
            activeTab === "fleet" 
              ? "border-[#032B73] text-[#032B73]" 
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <LayoutDashboard className="h-4.5 w-4.5" />
          <span>Active Shipment Fleet ({filteredShipments.length})</span>
        </button>

        <button
          id="tab-add"
          onClick={() => setActiveTab("add")}
          className={`flex items-center space-x-2 py-3 px-5 border-b-2 font-bold text-xs sm:text-sm tracking-wide shrink-0 transition-all ${
            activeTab === "add" 
              ? "border-[#032B73] text-[#032B73]" 
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Create New Shipment</span>
        </button>

        <button
          id="tab-update"
          disabled={!selectedShipment}
          onClick={() => setActiveTab("update")}
          className={`flex items-center space-x-2 py-3 px-5 border-b-2 font-bold text-xs sm:text-sm tracking-wide shrink-0 transition-all ${
            !selectedShipment ? "opacity-40 cursor-not-allowed" : ""
          } ${
            activeTab === "update" 
              ? "border-[#032B73] text-[#032B73]" 
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Sliders className="h-4.5 w-4.5" />
          <span>Transit Status Control</span>
        </button>

        <button
          id="tab-mawb"
          onClick={() => setActiveTab("mawb")}
          className={`flex items-center space-x-2 py-3 px-5 border-b-2 font-bold text-xs sm:text-sm tracking-wide shrink-0 transition-all ${
            activeTab === "mawb"
              ? "border-[#032B73] text-[#032B73]"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Plane className="h-4.5 w-4.5" />
          <span>Consolidated MAWBs ({consolidatedMawbGroups.length})</span>
        </button>

        <button
          id="tab-backups"
          onClick={() => setActiveTab("backups")}
          className={`flex items-center space-x-2 py-3 px-5 border-b-2 font-bold text-xs sm:text-sm tracking-wide shrink-0 transition-all ${
            activeTab === "backups" 
              ? "border-[#032B73] text-[#032B73]" 
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Database className="h-4.5 w-4.5" />
          <span>Server Backups & Security</span>
        </button>
      </div>

      {/* Tab Panels */}
      
      {/* 1. Fleet Panel */}
      {activeTab === "fleet" && (
        <div className="space-y-4 animate-[fadeIn_0.2s_ease-out]">
          
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
            
            {/* Search Input */}
            <div className="relative flex-grow max-w-md">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input
                id="fleet-search"
                type="text"
                placeholder="Search by Tracking ID, Sender, Receiver..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              />
            </div>

            {/* Selector Filters */}
            <div className="flex flex-wrap gap-2 items-center">
              
              <select
                id="filter-dest"
                value={filterDestination}
                onChange={(e) => setFilterDestination(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              >
                <option value="">All Destinations</option>
                {uniqueDestinations.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                id="filter-status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending Verify</option>
                <option value="transit">In Transit</option>
                <option value="delivered">Delivered</option>
                <option value="paused">On Hold</option>
              </select>

              <select
                id="filter-service"
                value={filterService}
                onChange={(e) => setFilterService(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
              >
                <option value="">All Service Speeds</option>
                <option value="Express">Express</option>
                <option value="Standard">Standard</option>
                <option value="Economy">Economy</option>
              </select>

              {/* Excel Exporter */}
              <button
                id="btn-export-excel"
                onClick={handleExportCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm"
              >
                <Download className="h-4 w-4" />
                <span className="sm:inline hidden">Export to Excel</span>
              </button>

            </div>
          </div>

          {/* Selective Export & Printing Action Bar */}
          <div className={`p-3 sm:px-4 sm:py-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            selectionState.selectedCount > 0
              ? "bg-[#032B73]/5 border-[#032B73]/30 shadow-xs"
              : "bg-white border-gray-200"
          }`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                id="selected-records-counter"
                aria-live="polite"
                className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors ${
                  selectionState.selectedCount > 0
                    ? "bg-[#032B73] text-white border border-[#032B73]"
                    : "bg-slate-100 text-gray-600 border border-gray-200"
                }`}
              >
                {selectionState.selectedCount > 0 && (
                  <span className="h-2 w-2 rounded-full bg-[#FFD700] shrink-0" />
                )}
                <span>{formatSelectionCountLabel(selectionState.selectedCount)}</span>
              </span>

              {selectionState.hiddenSelectedCount > 0 && (
                <span className="text-[11px] font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                  {selectionState.hiddenSelectedCount} hidden by current filter
                </span>
              )}

              {selectionState.selectedCount > 0 && (
                <button
                  id="btn-clear-selection"
                  type="button"
                  onClick={handleClearSelection}
                  className="inline-flex items-center space-x-1 text-xs font-bold text-gray-600 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg border border-transparent hover:border-red-200 transition-colors"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Clear Selection</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* OPTION 1: Print Selected Labels */}
              <button
                id="btn-print-selected-labels"
                type="button"
                onClick={() => handleOpenPrintSuite("labels")}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm border ${
                  selectionState.selectedCount > 0
                    ? "bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] border-[#FFD700]"
                    : "bg-white hover:bg-slate-50 text-gray-600 border-gray-300"
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Print Selected Labels</span>
              </button>

              {/* OPTION 2: Print Selected Shipment Documents */}
              <button
                id="btn-print-selected-documents"
                type="button"
                onClick={() => handleOpenPrintSuite("documents")}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm border ${
                  selectionState.selectedCount > 0
                    ? "bg-[#032B73] hover:bg-blue-900 text-white border-[#032B73]"
                    : "bg-white hover:bg-slate-50 text-gray-600 border-gray-300"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Print Selected Documents</span>
              </button>

              {/* OPTION 3: Print Selected Manifest */}
              <button
                id="btn-print-selected-manifest"
                type="button"
                onClick={() => handleOpenPrintSuite("manifest")}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm border ${
                  selectionState.selectedCount > 0
                    ? "bg-slate-800 hover:bg-slate-900 text-white border-slate-800"
                    : "bg-white hover:bg-slate-50 text-gray-600 border-gray-300"
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>Print Selected Manifest</span>
              </button>

              {/* Export Selected Dropdown (CSV & Excel) */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  id="btn-export-selected"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={exportMenuOpen}
                  onClick={handleToggleExportMenu}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm border ${
                    selectionState.selectedCount > 0
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700"
                      : "bg-white hover:bg-slate-50 text-gray-600 border-gray-300"
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Selected</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>

                {exportMenuOpen && selectionState.selectedCount > 0 && (
                  <div
                    role="menu"
                    aria-label="Export selected shipment format"
                    className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl border border-gray-200 shadow-xl py-1.5 z-30 animate-[fadeIn_0.15s_ease-out]"
                  >
                    <p className="px-3 py-1 text-[10px] font-mono font-bold uppercase text-gray-400 border-b border-gray-100">
                      {selectionState.selectedCount}{" "}
                      {selectionState.selectedCount === 1 ? "record" : "records"} ready
                    </p>
                    <button
                      id="btn-export-selected-csv"
                      type="button"
                      role="menuitem"
                      onClick={() => handleExportSelectedFormat("csv")}
                      className="w-full px-3 py-2.5 text-left text-xs font-semibold text-gray-800 hover:bg-blue-50 hover:text-[#032B73] flex items-center space-x-2.5 transition-colors"
                    >
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <span className="block font-bold">Export Selected to CSV</span>
                        <span className="block text-[10px] text-gray-400 font-mono">
                          Complete fields (.csv)
                        </span>
                      </div>
                    </button>
                    <button
                      id="btn-export-selected-xlsx"
                      type="button"
                      role="menuitem"
                      onClick={() => handleExportSelectedFormat("xlsx")}
                      className="w-full px-3 py-2.5 text-left text-xs font-semibold text-gray-800 hover:bg-blue-50 hover:text-[#032B73] flex items-center space-x-2.5 transition-colors"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />
                      <div>
                        <span className="block font-bold">Export Selected to Excel</span>
                        <span className="block text-[10px] text-gray-400 font-mono">
                          2-sheet workbook (.xlsx)
                        </span>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Core Shipments Data Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-100 text-[11px] font-mono font-bold text-gray-500 uppercase">
                    <th className="py-3 pl-3 pr-1 w-11 text-center">
                      <label
                        className="inline-flex items-center justify-center p-1.5 rounded hover:bg-slate-200/70 cursor-pointer"
                        title={
                          selectionState.allVisibleSelected
                            ? "Deselect all displayed shipments"
                            : "Select all displayed shipments"
                        }
                      >
                        <input
                          ref={selectAllCheckboxRef}
                          id="checkbox-select-all"
                          type="checkbox"
                          checked={selectionState.allVisibleSelected}
                          onChange={toggleSelectAllVisible}
                          disabled={filteredShipments.length === 0}
                          aria-label="Select all displayed shipments"
                          className="h-4 w-4 rounded border-gray-300 text-[#032B73] accent-[#032B73] focus:ring-2 focus:ring-[#032B73]/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                        />
                      </label>
                    </th>
                    <th className="py-3 px-4">Tracking Number</th>
                    <th className="py-3 px-4">Consignor & Receiver</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4">Logistics Stats</th>
                    <th className="py-3 px-4">Current Milestone</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                  {filteredShipments.length > 0 ? (
                    filteredShipments.map((s) => {
                      const isSel = selectedShipment?.trackingNumber === s.trackingNumber;
                      const selKey = getShipmentSelectionKey(s);
                      const isChecked = selectedTrackingNumbers.has(selKey);
                      return (
                        <tr 
                          key={selKey}
                          aria-selected={isChecked}
                          className={`transition-colors ${
                            isChecked
                              ? "bg-blue-50/75 shadow-[inset_4px_0_0_#FFD700] hover:bg-blue-50"
                              : isSel
                              ? "bg-blue-50/20 hover:bg-slate-50/70"
                              : "hover:bg-slate-50/60"
                          }`}
                        >
                          {/* Independent Row Selection Checkbox */}
                          <td className="py-3.5 pl-3 pr-1 text-center align-middle">
                            <label
                              className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-slate-200/60 cursor-pointer"
                              title={`Select shipment ${s.trackingNumber}`}
                            >
                              <input
                                id={`checkbox-select-${s.trackingNumber}`}
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleShipmentSelection(s)}
                                aria-label={`Select shipment ${s.trackingNumber}`}
                                className="h-4 w-4 rounded border-gray-300 text-[#032B73] accent-[#032B73] focus:ring-2 focus:ring-[#032B73]/30 cursor-pointer"
                              />
                            </label>
                          </td>

                          {/* Tracking details */}
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-bold text-gray-900 flex items-center space-x-1.5">
                              <span className="text-[#032B73]">{s.trackingNumber}</span>
                            </div>
                            <span className="text-[10px] text-gray-400 font-mono block">REF: {s.referenceNumber}</span>
                          </td>

                          {/* Consignee */}
                          <td className="py-3.5 px-4 space-y-0.5">
                            <p className="text-gray-800 font-bold leading-tight">From: {s.senderName}</p>
                            <p className="text-gray-500 leading-tight">To: {s.receiverName}</p>
                          </td>

                          {/* Destination */}
                          <td className="py-3.5 px-4 font-semibold text-gray-700 space-y-1">
                            <div className="flex items-center">
                              <MapPin className="h-3.5 w-3.5 text-gray-400 mr-1.5 shrink-0" />
                              <span>{s.destinationCountry}</span>
                            </div>
                            {(() => {
                              const addr = getReceiverAddress(s.notifications);
                              if (!addr) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => openEditShipment(s)}
                                  title="View or edit saved delivery address (admin only)"
                                  className="inline-flex items-center space-x-1 text-[9px] font-mono font-bold text-[#032B73] bg-slate-100 hover:bg-blue-50 border border-gray-200 px-1.5 py-0.5 rounded w-fit transition-colors"
                                >
                                  <span>{formatReceiverAddressBadge(addr)}</span>
                                </button>
                              );
                            })()}
                          </td>

                          {/* Weight & Type */}
                          <td className="py-3.5 px-4 font-mono text-[11px] space-y-0.5">
                            <p className="text-gray-700 font-bold">{s.weight} KG • {s.numberOfPackages} Pcs</p>
                            <span className="inline-block bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded text-[9px] uppercase tracking-wider font-bold">
                              {s.serviceType}
                            </span>
                            {(() => {
                              const pkgs = getShipmentPackages(s.notifications);
                              if (pkgs.length === 0) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => openEditShipment(s)}
                                  title="Edit internal package / carton details (admin only)"
                                  className="mt-1 flex items-center space-x-1 text-[9px] font-mono font-bold text-[#032B73] bg-blue-50 hover:bg-blue-100 border border-[#032B73]/20 px-1.5 py-0.5 rounded w-fit transition-colors"
                                >
                                  <Ruler className="h-2.5 w-2.5 shrink-0" />
                                  <span>{formatShipmentPackagesSummaryBadge(pkgs)}</span>
                                </button>
                              );
                            })()}
                          </td>

                          {/* Current Status Milestones */}
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide ${
                              s.currentMilestoneIndex === 23
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : s.isPaused
                                  ? "bg-red-100 text-red-800 border border-red-200 animate-pulse"
                                  : "bg-blue-100 text-blue-800 border border-blue-200"
                            }`}>
                              {s.isPaused ? "On Hold" : MILESTONES[s.currentMilestoneIndex].name}
                            </span>
                            {(() => {
                              const flight = getInternationalFlightInfo(s.milestoneHistory);
                              if (!flight) return null;
                              const isPre =
                                s.currentMilestoneIndex < INTERNATIONAL_DEPARTURE_MILESTONE_INDEX ||
                                !flight.departureConfirmed ||
                                isFlightInfoPreDepartureOnly(s.milestoneHistory);
                              return (
                                <button
                                  type="button"
                                  onClick={() => selectForMilestoneUpdate(s, INTERNATIONAL_DEPARTURE_MILESTONE_INDEX)}
                                  title="Edit international airline & MAWB details"
                                  className="mt-1 flex items-center space-x-1 text-[10px] font-mono font-bold text-white bg-[#032B73] hover:bg-blue-900 border border-[#032B73] px-2 py-0.5 rounded w-fit transition-colors"
                                >
                                  <Plane className="h-3 w-3 text-[#FFD700] shrink-0" />
                                  <span>
                                    {getDisplayAirlineName(flight)} • {flight.mawbNumber}
                                    {isPre ? " (Pre-Dep)" : ""}
                                  </span>
                                </button>
                              );
                            })()}
                            {(() => {
                              const tp = getThirdPartyTracking(s.milestoneHistory);
                              if (!tp) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => selectForMilestoneUpdate(s, LOCAL_DISTRIBUTION_MILESTONE_INDEX)}
                                  title="Edit third-party carrier handover"
                                  className="mt-1 flex items-center space-x-1 text-[10px] font-mono font-bold text-[#032B73] bg-[#FFD700]/25 hover:bg-[#FFD700]/45 border border-[#FFD700] px-2 py-0.5 rounded w-fit transition-colors"
                                >
                                  <Truck className="h-3 w-3 shrink-0" />
                                  <span>{getDisplayCarrierName(tp)}: {tp.trackingNumber}</span>
                                </button>
                              );
                            })()}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end space-x-2">
                              
                              {/* Quick Track link */}
                              <button
                                id={`btn-track-${s.trackingNumber}`}
                                title="Customer View"
                                onClick={() => onTrackingRequest(s.trackingNumber)}
                                className="p-1.5 text-gray-400 hover:text-[#032B73] hover:bg-gray-100 rounded transition-all"
                              >
                                <Eye className="h-4 w-4" />
                              </button>

                              {/* Milestone control */}
                              <button
                                id={`btn-milestone-${s.trackingNumber}`}
                                title="Milestone Stage"
                                onClick={() => selectForMilestoneUpdate(s)}
                                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all"
                              >
                                <Sliders className="h-4 w-4" />
                              </button>

                              {/* Quick edit */}
                              <button
                                id={`btn-edit-${s.trackingNumber}`}
                                title="Edit Core Fields"
                                onClick={() => openEditShipment(s)}
                                className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-all"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>

                              {/* Quick hold / resume toggle */}
                              <button
                                id={`btn-hold-${s.trackingNumber}`}
                                title={s.isPaused ? "Resume Dispatch" : "Pause / Hold"}
                                onClick={() => handlePauseToggle(s)}
                                className={`p-1.5 rounded transition-all ${
                                  s.isPaused 
                                    ? "text-emerald-600 bg-emerald-50 hover:bg-emerald-100" 
                                    : "text-red-500 hover:text-red-700 hover:bg-red-50"
                                }`}
                              >
                                {s.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                              </button>

                              {/* Delete */}
                              <button
                                id={`btn-delete-${s.trackingNumber}`}
                                title="Delete Permanently"
                                onClick={() => handleDeleteShipment(s.trackingNumber)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>

                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400 font-mono">
                        No active shipments matching your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Edit Modal Layer (Conditional Overlap) */}
          {editingShipment && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-2xl w-full overflow-hidden animate-[zoomIn_0.2s_ease-out]">
                <div className="bg-[#032B73] text-white p-5 flex justify-between items-center border-b-4 border-[#FFD700]">
                  <h3 className="text-lg font-black tracking-tight">Edit Shipment Fields - {editingShipment.trackingNumber}</h3>
                  <button 
                    onClick={closeEditShipment}
                    className="text-white/80 hover:text-white font-bold"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleUpdateCoreShipment} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">SENDER/CONSIGNOR HUB</label>
                      <input
                        type="text"
                        value={editingShipment.senderName}
                        onChange={(e) => setEditingShipment({ ...editingShipment, senderName: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>
                    
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">RECEIVER/CONSIGNEE NAME</label>
                      <input
                        type="text"
                        value={editingShipment.receiverName}
                        onChange={(e) => setEditingShipment({ ...editingShipment, receiverName: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">CONSIGNEE PHONE</label>
                      <input
                        type="text"
                        value={editingShipment.phoneNumber || ""}
                        onChange={(e) => setEditingShipment({ ...editingShipment, phoneNumber: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">DESTINATION PORT</label>
                      <input
                        type="text"
                        value={editingShipment.destinationCountry}
                        onChange={(e) => setEditingShipment({ ...editingShipment, destinationCountry: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">PORT GATEWAY (MAP LABEL)</label>
                      <input
                        type="text"
                        placeholder="e.g. JFK, LHR, YYZ, MIA"
                        value={editingShipment.portGateway || ""}
                        onChange={(e) => setEditingShipment({ ...editingShipment, portGateway: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                      />
                      <p className="text-[9px] text-gray-400">Customizes the live tracking map's destination airport label directly.</p>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">WEIGHT (KG)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingShipment.weight}
                        onChange={(e) => setEditingShipment({ ...editingShipment, weight: parseFloat(e.target.value) || 0.1 })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">PARCEL COUNT</label>
                      <input
                        type="number"
                        value={editingShipment.numberOfPackages}
                        onChange={(e) => setEditingShipment({ ...editingShipment, numberOfPackages: parseInt(e.target.value) || 1 })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">EST. ARRIVAL DATE</label>
                      <input
                        type="date"
                        value={editingShipment.expectedDeliveryDate.split('T')[0]}
                        onChange={(e) => setEditingShipment({ ...editingShipment, expectedDeliveryDate: e.target.value })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-bold text-gray-400 block">SERVICE SPEED</label>
                      <select
                        value={editingShipment.serviceType}
                        onChange={(e) => setEditingShipment({ ...editingShipment, serviceType: e.target.value as any })}
                        className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                      >
                        <option value="Express">Express Speed</option>
                        <option value="Standard">Standard Speed</option>
                        <option value="Economy">Economy Speed</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1 pt-2">
                    <label className="text-[11px] font-mono font-bold text-gray-400 block">SHIPMENT REMARKS / PRIVATE NOTES</label>
                    <textarea
                      rows={3}
                      value={editingShipment.shipmentNotes}
                      onChange={(e) => setEditingShipment({ ...editingShipment, shipmentNotes: e.target.value })}
                      className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                    />
                  </div>

                  {/* Admin-Only Multi-Package / Carton Details Section */}
                  {(() => {
                    const modalSummary = calculateDraftFormsSummary(editPkgForms);
                    const hasAnyInput =
                      getShipmentPackages(editingShipment.notifications).length > 0 ||
                      editPkgForms.some(
                        (f) => f.lengthIn || f.widthIn || f.heightIn || f.actualWeightLbs
                      );

                    return (
                      <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 space-y-3 mt-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                          <div className="flex items-center space-x-2">
                            <Ruler className="h-4 w-4 text-[#032B73]" />
                            <span className="text-xs font-black uppercase tracking-wider text-[#032B73]">
                              PACKAGE / CARTON DETAILS
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider">
                              Admin Only
                            </span>
                          </div>
                          {hasAnyInput && (
                            <button
                              id="btn-clear-edit-pkg"
                              type="button"
                              onClick={() => {
                                setEditPkgForms([createEmptyPackageForm()]);
                                setEditPkgError(null);
                                setEditPkgCleared(true);
                              }}
                              className="text-[10px] font-bold text-red-600 hover:underline"
                            >
                              Clear All Packages
                            </button>
                          )}
                        </div>

                        <p className="text-[10px] text-gray-500">
                          Add one or more boxes under this same Shipplix AWB (hidden from customer tracking page). Does not overwrite original Weight (KG).
                        </p>

                        {editPkgError && (
                          <div className="bg-red-50 border-l-4 border-red-500 rounded px-3 py-2 text-xs text-red-700 flex items-center space-x-1.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{editPkgError}</span>
                          </div>
                        )}

                        <div className="space-y-3">
                          {editPkgForms.map((pkgForm, idx) => {
                            const dimWt = calculateDimWeightFromForm(pkgForm);
                            return (
                              <div
                                key={pkgForm.id || idx}
                                className="bg-white rounded-lg border border-gray-200 p-3 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
                                  <span className="text-[11px] font-mono font-black uppercase text-[#032B73]">
                                    Package {idx + 1}
                                  </span>
                                  <div className="flex items-center space-x-2">
                                    {dimWt !== null && (
                                      <span className="text-[9px] font-mono font-bold bg-slate-100 text-gray-600 border border-gray-200 px-2 py-0.5 rounded-full">
                                        DIM (÷{US_DIM_DIVISOR}): {formatMeasurement(dimWt)} lbs
                                      </span>
                                    )}
                                    {editPkgForms.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditPkgError(null);
                                          setEditPkgForms((prev) =>
                                            prev.filter((_, i) => i !== idx)
                                          );
                                        }}
                                        className="text-[10px] font-bold text-red-600 hover:bg-red-50 px-1.5 py-0.5 rounded border border-red-200"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-mono font-bold text-gray-500 uppercase block">
                                      Length (in)
                                    </label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0.01"
                                      placeholder="e.g. 24"
                                      value={pkgForm.lengthIn}
                                      onChange={(e) => {
                                        setEditPkgError(null);
                                        setEditPkgCleared(false);
                                        const val = e.target.value;
                                        setEditPkgForms((prev) =>
                                          prev.map((row, i) =>
                                            i === idx ? { ...row, lengthIn: val } : row
                                          )
                                        );
                                      }}
                                      className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-mono font-bold text-gray-500 uppercase block">
                                      Width (in)
                                    </label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0.01"
                                      placeholder="e.g. 16"
                                      value={pkgForm.widthIn}
                                      onChange={(e) => {
                                        setEditPkgError(null);
                                        setEditPkgCleared(false);
                                        const val = e.target.value;
                                        setEditPkgForms((prev) =>
                                          prev.map((row, i) =>
                                            i === idx ? { ...row, widthIn: val } : row
                                          )
                                        );
                                      }}
                                      className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-mono font-bold text-gray-500 uppercase block">
                                      Height (in)
                                    </label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0.01"
                                      placeholder="e.g. 15"
                                      value={pkgForm.heightIn}
                                      onChange={(e) => {
                                        setEditPkgError(null);
                                        setEditPkgCleared(false);
                                        const val = e.target.value;
                                        setEditPkgForms((prev) =>
                                          prev.map((row, i) =>
                                            i === idx ? { ...row, heightIn: val } : row
                                          )
                                        );
                                      }}
                                      className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-mono font-bold text-[#032B73] uppercase block">
                                      Gross Wt (lbs)
                                    </label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0.01"
                                      placeholder="e.g. 21"
                                      value={pkgForm.actualWeightLbs}
                                      onChange={(e) => {
                                        setEditPkgError(null);
                                        setEditPkgCleared(false);
                                        const val = e.target.value;
                                        setEditPkgForms((prev) =>
                                          prev.map((row, i) =>
                                            i === idx
                                              ? { ...row, actualWeightLbs: val }
                                              : row
                                          )
                                        );
                                      }}
                                      className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <button
                          id="btn-modal-add-another-pkg"
                          type="button"
                          onClick={() => {
                            setEditPkgError(null);
                            setEditPkgCleared(false);
                            setEditPkgForms((prev) => [...prev, createEmptyPackageForm()]);
                          }}
                          className="inline-flex items-center space-x-1.5 bg-white hover:bg-blue-50 text-[#032B73] border border-dashed border-[#032B73]/40 px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>ADD ANOTHER PACKAGE</span>
                        </button>

                        {modalSummary.totalPackages > 0 && (
                          <div className="bg-white border border-[#032B73]/20 rounded-lg p-3 space-y-1.5 text-[11px] font-mono">
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="font-bold text-[#032B73]">
                                Total Packages: {modalSummary.totalPackages}
                              </span>
                              <span className="font-black text-[#032B73]">
                                Total Actual Gross Wt:{" "}
                                {modalSummary.hasAnyActualWeight
                                  ? `${formatMeasurement(modalSummary.totalActualWeightLbs)} lbs`
                                  : "—"}
                              </span>
                              {modalSummary.totalDimWeightLbs !== null && (
                                <span className="text-gray-500">
                                  Combined DIM (÷{US_DIM_DIVISOR}):{" "}
                                  {formatMeasurement(modalSummary.totalDimWeightLbs)} lbs
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] font-sans text-gray-400">
                              DIM weight is for reference only; final billable weight depends on carrier rating and rounding rules.
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Admin-Only Complete Delivery Address Section */}
                  <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 space-y-3 mt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-[#032B73]" />
                        <span className="text-xs font-black uppercase tracking-wider text-[#032B73]">
                          Complete Delivery Address
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider">
                          Admin Only
                        </span>
                      </div>
                      {(getReceiverAddress(editingShipment.notifications) ||
                        hasAnyAddressInput(editAddrForm)) && (
                        <button
                          id="btn-clear-edit-addr"
                          type="button"
                          onClick={() => {
                            setEditAddrForm(
                              createEmptyReceiverAddressForm(
                                editingShipment.destinationCountry || "United States"
                              )
                            );
                            setEditAddrError(null);
                            setEditAddrCleared(true);
                          }}
                          className="text-[10px] font-bold text-red-600 hover:underline"
                        >
                          Clear Address
                        </button>
                      )}
                    </div>

                    <p className="text-[10px] text-gray-500">
                      Private structured receiver delivery address (hidden from customers). Apt/Suite and additional info are optional.
                    </p>

                    {editAddrError && (
                      <div className="bg-red-50 border-l-4 border-red-500 rounded px-3 py-2 text-xs text-red-700 flex items-center space-x-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{editAddrError}</span>
                      </div>
                    )}

                    <ReceiverAddressFields
                      idPrefix="edit-addr"
                      value={editAddrForm}
                      onChange={(next) => {
                        setEditAddrError(null);
                        setEditAddrCleared(false);
                        setEditAddrForm(next);
                      }}
                    />
                  </div>

                  {/* Admin-Only Sender Contact & Address Details */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
                        <UserCheck className="h-4 w-4" />
                        <span>Sender Contact &amp; Address (Optional)</span>
                      </span>
                      {(Boolean(getSenderDetails(editingShipment.notifications)) ||
                        Boolean(editSenderForm.phoneNumber || editSenderForm.email || editSenderForm.streetAddress)) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditSenderForm(createEmptySenderDetailsForm(editingShipment.originCountry || "Nigeria"));
                            setEditSenderError(null);
                            setEditSenderCleared(true);
                          }}
                          className="text-[10px] font-bold text-red-600 hover:underline"
                        >
                          Clear Sender Info
                        </button>
                      )}
                    </div>

                    {editSenderError && (
                      <div className="bg-red-50 border-l-4 border-red-500 rounded px-3 py-2 text-xs text-red-700 flex items-center space-x-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{editSenderError}</span>
                      </div>
                    )}

                    <SenderDetailsFields
                      idPrefix="edit"
                      value={editSenderForm}
                      onChange={(next) => {
                        setEditSenderError(null);
                        setEditSenderCleared(false);
                        setEditSenderForm(next);
                      }}
                    />
                  </div>

                  <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={closeEditShipment}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg text-xs font-bold transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={actionLoading === "edit"}
                      className="bg-[#032B73] text-[#FFD700] hover:bg-blue-900 px-5 py-2.5 rounded-lg text-xs font-black transition-all flex items-center space-x-2 shadow"
                    >
                      {actionLoading === "edit" ? <RefreshCw className="h-4.5 w-4.5 animate-spin" /> : <span>Apply Changes</span>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      )}

      {/* 2. Create Shipment Panel */}
      {activeTab === "add" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-slate-50 border-b border-gray-100 p-5 flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-[#032B73]">New Shipment Registration</h3>
              <p className="text-xs text-gray-500">Add a new verified parcel to the Shipplix registry</p>
            </div>
            
            <button
              id="btn-auto-tracking"
              type="button"
              onClick={handleGenerateTracking}
              className="bg-[#032B73] hover:bg-blue-900 text-[#FFD700] px-3.5 py-1.5 rounded-lg text-[11px] font-bold tracking-wider uppercase font-mono transition-all shadow-xs"
            >
              Generate ID
            </button>
          </div>

          <form onSubmit={handleCreateShipment} className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Tracking ID <span className="text-red-500">*</span></label>
                <input
                  id="form-tracking"
                  type="text"
                  placeholder="e.g. SPX-20260625-5522"
                  value={newShipment.trackingNumber}
                  onChange={(e) => setNewShipment({ ...newShipment, trackingNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono font-bold uppercase"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Reference Number</label>
                <input
                  id="form-reference"
                  type="text"
                  placeholder="e.g. REF-29103847"
                  value={newShipment.referenceNumber}
                  onChange={(e) => setNewShipment({ ...newShipment, referenceNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono font-bold uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Service Speed <span className="text-red-500">*</span></label>
                <select
                  id="form-service"
                  value={newShipment.serviceType}
                  onChange={(e) => setNewShipment({ ...newShipment, serviceType: e.target.value as any })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                >
                  <option value="Express">Express Delivery</option>
                  <option value="Standard">Standard Courier</option>
                  <option value="Economy">Economy Freight</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Sender / Consignor <span className="text-red-500">*</span></label>
                <input
                  id="form-sender"
                  type="text"
                  placeholder="Sender name or exporter hub"
                  value={newShipment.senderName}
                  onChange={(e) => setNewShipment({ ...newShipment, senderName: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Consignee / Receiver <span className="text-red-500">*</span></label>
                <input
                  id="form-receiver"
                  type="text"
                  placeholder="Full recipient name"
                  value={newShipment.receiverName}
                  onChange={(e) => setNewShipment({ ...newShipment, receiverName: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Consignee Contact Phone</label>
                <input
                  id="form-phone"
                  type="text"
                  placeholder="e.g. +1 (415) 555-0199"
                  value={newShipment.phoneNumber}
                  onChange={(e) => setNewShipment({ ...newShipment, phoneNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Origin Center</label>
                <input
                  id="form-origin"
                  type="text"
                  value={newShipment.originCountry}
                  onChange={(e) => setNewShipment({ ...newShipment, originCountry: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-semibold bg-gray-50"
                  readOnly
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Destination Country <span className="text-red-500">*</span></label>
                <select
                  id="form-destination"
                  value={newShipment.destinationCountry}
                  onChange={(e) => {
                    const nextDest = e.target.value;
                    setNewShipment({ ...newShipment, destinationCountry: nextDest });
                    setNewAddrForm((prev) => ({
                      ...prev,
                      country: nextDest,
                    }));
                  }}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-semibold"
                >
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Canada">Canada</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Port Gateway (Map Label)</label>
                <input
                  id="form-portgateway"
                  type="text"
                  placeholder="e.g. JFK, LHR, YYZ, MIA"
                  value={newShipment.portGateway || ""}
                  onChange={(e) => setNewShipment({ ...newShipment, portGateway: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
                />
                <p className="text-[9px] text-gray-400">Customizes the destination terminal code on the live tracking map (falls back to defaults if left blank).</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Booking Date</label>
                <input
                  id="form-booking"
                  type="date"
                  value={newShipment.bookingDate}
                  onChange={(e) => setNewShipment({ ...newShipment, bookingDate: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Gross Weight (KG)</label>
                <input
                  id="form-weight"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 15.50"
                  value={newShipment.weight}
                  onChange={(e) => setNewShipment({ ...newShipment, weight: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Number of Packages</label>
                <input
                  id="form-packages"
                  type="number"
                  placeholder="e.g. 2"
                  value={newShipment.numberOfPackages}
                  onChange={(e) => setNewShipment({ ...newShipment, numberOfPackages: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Expected Delivery Date</label>
                <input
                  id="form-delivery"
                  type="date"
                  value={newShipment.expectedDeliveryDate}
                  onChange={(e) => setNewShipment({ ...newShipment, expectedDeliveryDate: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-mono"
                  required
                />
              </div>

            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">Exporters Notes & Content stencil specifications</label>
              <textarea
                id="form-notes"
                rows={3}
                placeholder="Declare types of food, clothing, fragile warnings, and package dimensions here..."
                value={newShipment.shipmentNotes}
                onChange={(e) => setNewShipment({ ...newShipment, shipmentNotes: e.target.value })}
                className="w-full border border-gray-200 rounded-lg p-2.5 text-sm"
              />
            </div>

            {/* Optional Complete Delivery Address captured during Booking */}
            <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2.5">
                <div className="flex items-center space-x-2">
                  <div className="h-7 w-7 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
                    <MapPin className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
                      Complete Delivery Address
                    </h4>
                    <p className="text-[10px] text-gray-500">
                      Optional during booking — automatically saved onto the shipment record (admin only, hidden from public tracking).
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#032B73]/10 text-[#032B73] border border-[#032B73]/20 uppercase tracking-wider">
                  Admin Only
                </span>
              </div>

              {newAddrError && (
                <div
                  id="new-addr-error"
                  className="bg-red-50 border-l-4 border-red-500 rounded px-3 py-2 text-xs text-red-700 flex items-center space-x-1.5"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{newAddrError}</span>
                </div>
              )}

              <ReceiverAddressFields
                idPrefix="new-addr"
                value={newAddrForm}
                onChange={(next) => {
                  setNewAddrError(null);
                  setNewAddrForm(next);
                }}
              />
            </div>

            {/* Optional Sender Contact & Address Details */}
            <div className="p-4 rounded-xl bg-slate-50 border border-gray-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#032B73] flex items-center space-x-1.5">
                  <UserCheck className="h-4 w-4" />
                  <span>Sender Contact &amp; Address (Optional)</span>
                </span>
                <span className="text-[10px] font-mono font-bold text-[#032B73] bg-white border border-gray-200 px-2 py-0.5 rounded-full">
                  Admin Only
                </span>
              </div>

              {newSenderError && (
                <div className="bg-red-50 border-l-4 border-red-500 rounded px-3 py-2 text-xs text-red-700 flex items-center space-x-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{newSenderError}</span>
                </div>
              )}

              <SenderDetailsFields
                idPrefix="new"
                value={newSenderForm}
                onChange={(next) => {
                  setNewSenderError(null);
                  setNewSenderForm(next);
                }}
              />
            </div>

            <div className="flex justify-end space-x-3 border-t border-gray-100 pt-5">
              <button
                type="button"
                onClick={() => setActiveTab("fleet")}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-5 py-3 rounded-lg text-xs font-bold transition-all"
              >
                Discard
              </button>
              <button
                id="btn-register-submit"
                type="submit"
                disabled={actionLoading === "create"}
                className="bg-[#032B73] hover:bg-blue-900 text-[#FFD700] px-7 py-3 rounded-lg text-xs font-black transition-all flex items-center space-x-2 shadow"
              >
                {actionLoading === "create" ? (
                  <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Register Shipplix Cargo Parcel</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Milestone Controller Panel */}
      {activeTab === "update" && selectedShipment && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6 animate-[fadeIn_0.2s_ease-out]">
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-100 pb-4 gap-4">
            <div>
              <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-800 px-2.5 py-1 rounded border border-blue-100">
                STAGE ADVANCEMENT WORKSPACE
              </span>
              <h3 className="text-base font-bold text-[#032B73] mt-1">
                Milestone Status Control: <span className="font-mono">{selectedShipment.trackingNumber}</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Consignee: <strong className="text-gray-700">{selectedShipment.receiverName}</strong> ({selectedShipment.destinationCountry}{selectedShipment.portGateway ? ` - ${selectedShipment.portGateway}` : ""})
              </p>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-gray-400 font-mono block">CURRENT STATUS STAGE</span>
              <span className="inline-flex bg-blue-100 text-blue-800 text-xs font-black px-3 py-1.5 rounded-full mt-1">
                Stage {selectedShipment.currentMilestoneIndex + 1}: {MILESTONES[selectedShipment.currentMilestoneIndex].name}
              </span>
            </div>
          </div>

          <form onSubmit={handleUpdateMilestone} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Left: Predefined milestone selectors */}
            <div className="md:col-span-1 space-y-1.5">
              <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">
                Select Transit Milestone (1 to {MILESTONES.length})
              </label>
              
              <div className="border border-gray-200 rounded-lg max-h-[350px] overflow-y-auto divide-y divide-gray-100 shadow-inner">
                {MILESTONES.map((mil, mIdx) => {
                  const isCur = mIdx === milestoneUpdate.milestoneIndex;
                  const isPast = mIdx <= selectedShipment.currentMilestoneIndex;
                  return (
                    <button
                      id={`select-milestone-${mIdx}`}
                      key={mIdx}
                      type="button"
                      onClick={() => setMilestoneUpdate({
                        milestoneIndex: mIdx,
                        customDescription: MILESTONES[mIdx].description
                      })}
                      className={`w-full text-left p-2.5 text-xs font-semibold flex items-center justify-between transition-colors ${
                        isCur 
                          ? "bg-[#032B73] text-white" 
                          : isPast 
                            ? "bg-blue-50/50 text-blue-900 hover:bg-blue-50" 
                            : "bg-white text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-[10px] opacity-60">{(mIdx + 1).toString().padStart(2, '0')}.</span>
                        <span className="truncate">{mil.name}</span>
                      </div>
                      
                      {isPast && !isCur && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Milestone notes and submit (2 cols on desktop) */}
            <div className="md:col-span-2 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                  <h4 className="text-xs font-bold text-blue-900 mb-1 font-mono uppercase">
                    ADVANCING TO STAGE {milestoneUpdate.milestoneIndex + 1}: {MILESTONES[milestoneUpdate.milestoneIndex].name}
                  </h4>
                  <p className="text-xs text-blue-700 leading-normal">
                    This selection advances the customer timeline. It generates simulated dispatch security email to <strong>shipplixservices@gmail.com</strong> and WhatsApp API updates to the consignee phone contact.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-baseline">
                    <label className="text-[11px] font-mono font-bold text-gray-500 block uppercase">
                      Custom Transit Stage Description
                    </label>
                    <button
                      id="btn-reset-descr"
                      type="button"
                      onClick={() => setMilestoneUpdate({
                        ...milestoneUpdate,
                        customDescription: MILESTONES[milestoneUpdate.milestoneIndex].description
                      })}
                      className="text-blue-700 hover:underline text-[10px] font-bold"
                    >
                      Reset to Default Template
                    </button>
                  </div>
                  <textarea
                    id="textarea-custom-desc"
                    rows={4}
                    value={milestoneUpdate.customDescription}
                    onChange={(e) => setMilestoneUpdate({ ...milestoneUpdate, customDescription: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-xs sm:text-sm"
                    required
                  />
                </div>

                {/* Quick banner when viewing a different stage on a shipment with saved airline / MAWB info */}
                {milestoneUpdate.milestoneIndex !== INTERNATIONAL_DEPARTURE_MILESTONE_INDEX && (() => {
                  const savedFlight = getInternationalFlightInfo(selectedShipment.milestoneHistory);
                  if (!savedFlight) return null;
                  const isPre =
                    selectedShipment.currentMilestoneIndex < INTERNATIONAL_DEPARTURE_MILESTONE_INDEX ||
                    !savedFlight.departureConfirmed ||
                    isFlightInfoPreDepartureOnly(selectedShipment.milestoneHistory);
                  return (
                    <div className="bg-blue-50 border border-[#032B73]/30 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-start space-x-2 text-xs text-[#032B73]">
                        <Plane className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-black uppercase tracking-wide block">
                            Airline &amp; MAWB Linked {isPre ? "(Pre-Departure • Hidden)" : "(Confirmed)"}
                          </span>
                          <span className="font-mono text-[11px] text-gray-700">
                            {getDisplayAirlineName(savedFlight)} • MAWB: {savedFlight.mawbNumber}
                            {savedFlight.flightNumber ? ` • ${savedFlight.flightNumber}` : ""}
                          </span>
                        </div>
                      </div>
                      <button
                        id="btn-jump-international-flight"
                        type="button"
                        onClick={() => {
                          setMilestoneUpdate({
                            milestoneIndex: INTERNATIONAL_DEPARTURE_MILESTONE_INDEX,
                            customDescription: MILESTONES[INTERNATIONAL_DEPARTURE_MILESTONE_INDEX].description
                          });
                        }}
                        className="bg-[#032B73] hover:bg-blue-900 text-[#FFD700] text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0 transition-colors"
                      >
                        Manage Airline Details
                      </button>
                    </div>
                  );
                })()}

                {/* Notice when International Departure is selected */}
                {milestoneUpdate.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX && (
                  <div className="bg-[#032B73]/5 border border-[#032B73]/20 rounded-xl p-3 text-xs text-[#032B73] flex items-center space-x-2">
                    <Plane className="h-4 w-4 shrink-0" />
                    <span>
                      Enter or update the airline, Master Air Waybill (MAWB), and flight details in the{" "}
                      <strong>INTERNATIONAL AIRLINE &amp; CARGO DETAILS</strong> section directly below.
                    </span>
                  </div>
                )}

                {/* Quick banner when viewing a different stage on a shipment with saved carrier handover info */}
                {milestoneUpdate.milestoneIndex !== LOCAL_DISTRIBUTION_MILESTONE_INDEX && (() => {
                  const savedCarrier = getThirdPartyTracking(selectedShipment.milestoneHistory);
                  if (!savedCarrier) return null;
                  return (
                    <div className="bg-[#FFD700]/15 border border-[#FFD700] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-start space-x-2 text-xs text-[#032B73]">
                        <Truck className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-black uppercase tracking-wide block">
                            Third-Party Carrier Linked
                          </span>
                          <span className="font-mono text-[11px] text-gray-700">
                            {getDisplayCarrierName(savedCarrier)} • {savedCarrier.trackingNumber}
                          </span>
                        </div>
                      </div>
                      <button
                        id="btn-jump-carrier-handover"
                        type="button"
                        onClick={() => {
                          setMilestoneUpdate({
                            milestoneIndex: LOCAL_DISTRIBUTION_MILESTONE_INDEX,
                            customDescription: MILESTONES[LOCAL_DISTRIBUTION_MILESTONE_INDEX].description
                          });
                          syncThirdPartyFormFromShipment(selectedShipment);
                        }}
                        className="bg-[#032B73] hover:bg-blue-900 text-[#FFD700] text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0 transition-colors"
                      >
                        Edit / Remove Handover
                      </button>
                    </div>
                  );
                })()}

                {/* Third-Party Domestic Carrier Handover Section (Local Distribution Processing) */}
                {milestoneUpdate.milestoneIndex === LOCAL_DISTRIBUTION_MILESTONE_INDEX && (() => {
                  const savedCarrier = getThirdPartyTracking(selectedShipment.milestoneHistory);
                  return (
                    <div
                      id="admin-third-party-carrier-section"
                      className="rounded-xl border-2 border-[#FFD700] bg-slate-50 p-4 sm:p-5 space-y-4 shadow-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
                        <div className="flex items-center space-x-2">
                          <div className="h-7 w-7 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
                            <Truck className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-[#032B73]">
                              Third-Party Carrier Handover (Domestic Delivery)
                            </h4>
                            <p className="text-[11px] text-gray-500">
                              Linked directly to <span className="font-mono font-bold text-[#032B73]">{selectedShipment.trackingNumber}</span>. Does not change the Shipplix milestone status automatically.
                            </p>
                          </div>
                        </div>

                        {savedCarrier && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase tracking-wider w-fit">
                            Saved: {getDisplayCarrierName(savedCarrier)}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1">
                          <label
                            htmlFor="carrier-name-select"
                            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                          >
                            Carrier Name
                          </label>
                          <select
                            id="carrier-name-select"
                            value={thirdPartyForm.carrierName}
                            onChange={(e) => setThirdPartyForm({
                              ...thirdPartyForm,
                              carrierName: e.target.value as ThirdPartyCarrierName
                            })}
                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                          >
                            {CARRIER_OPTIONS.map((carrier) => (
                              <option key={carrier} value={carrier}>
                                {carrier}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="carrier-handover-date"
                            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                          >
                            Handover Date
                          </label>
                          <input
                            id="carrier-handover-date"
                            type="date"
                            value={thirdPartyForm.handoverDate}
                            onChange={(e) => setThirdPartyForm({
                              ...thirdPartyForm,
                              handoverDate: e.target.value
                            })}
                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <label
                            htmlFor="carrier-tracking-input"
                            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                          >
                            Third-Party Tracking Number
                          </label>
                          <input
                            id="carrier-tracking-input"
                            type="text"
                            placeholder="Enter domestic carrier tracking number (e.g. 773491827364)"
                            value={thirdPartyForm.trackingNumber}
                            onChange={(e) => setThirdPartyForm({
                              ...thirdPartyForm,
                              trackingNumber: e.target.value
                            })}
                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                          />
                        </div>

                        {thirdPartyForm.carrierName === "Other" && (
                          <>
                            <div className="space-y-1">
                              <label
                                htmlFor="carrier-custom-name"
                                className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                              >
                                Custom Carrier Name (Optional)
                              </label>
                              <input
                                id="carrier-custom-name"
                                type="text"
                                placeholder="e.g. OnTrac, LaserShip"
                                value={thirdPartyForm.customCarrierName}
                                onChange={(e) => setThirdPartyForm({
                                  ...thirdPartyForm,
                                  customCarrierName: e.target.value
                                })}
                                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                              />
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor="carrier-custom-url"
                                className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                              >
                                Tracking URL (Optional, https://)
                              </label>
                              <input
                                id="carrier-custom-url"
                                type="url"
                                placeholder="https://carrier.example/track?id=..."
                                value={thirdPartyForm.trackingUrl}
                                onChange={(e) => setThirdPartyForm({
                                  ...thirdPartyForm,
                                  trackingUrl: e.target.value
                                })}
                                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                              />
                            </div>
                          </>
                        )}

                        <div className="space-y-1 sm:col-span-2">
                          <label
                            htmlFor="carrier-handover-note"
                            className="text-[10px] font-mono font-bold text-gray-600 uppercase block"
                          >
                            Optional Handover Note
                          </label>
                          <textarea
                            id="carrier-handover-note"
                            rows={2}
                            placeholder="Optional note about the domestic carrier transfer..."
                            value={thirdPartyForm.handoverNote}
                            onChange={(e) => setThirdPartyForm({
                              ...thirdPartyForm,
                              handoverNote: e.target.value
                            })}
                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#032B73]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200">
                        <div className="flex items-center space-x-2">
                          {savedCarrier && !confirmRemoveCarrier && (
                            <button
                              id="btn-remove-carrier-trigger"
                              type="button"
                              disabled={actionLoading === "carrier-remove"}
                              onClick={() => setConfirmRemoveCarrier(true)}
                              className="inline-flex items-center space-x-1 text-red-600 hover:bg-red-50 border border-red-200 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove Tracking Info</span>
                            </button>
                          )}

                          {savedCarrier && confirmRemoveCarrier && (
                            <div className="flex items-center space-x-2">
                              <span className="text-[11px] font-semibold text-red-700">
                                Hide from customer?
                              </span>
                              <button
                                id="btn-remove-carrier-confirm"
                                type="button"
                                disabled={actionLoading === "carrier-remove"}
                                onClick={handleRemoveThirdPartyTracking}
                                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center space-x-1"
                              >
                                {actionLoading === "carrier-remove" ? (
                                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <span>Confirm Remove</span>
                                )}
                              </button>
                              <button
                                id="btn-remove-carrier-cancel"
                                type="button"
                                onClick={() => setConfirmRemoveCarrier(false)}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          id="btn-save-carrier-handover"
                          type="button"
                          disabled={actionLoading === "carrier-save"}
                          onClick={handleSaveThirdPartyTracking}
                          className="inline-flex items-center space-x-1.5 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-4 py-2 rounded-lg text-xs font-black shadow-sm transition-colors"
                        >
                          {actionLoading === "carrier-save" ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          <span>{savedCarrier ? "Update Carrier Info" : "Save Carrier Info"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveTab("fleet")}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-5 py-3 rounded-lg text-xs font-bold transition-all"
                >
                  Return to Fleet
                </button>
                <button
                  id="btn-update-stage"
                  type="submit"
                  disabled={actionLoading === "milestone"}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-7 py-3 rounded-lg text-xs font-black transition-all flex items-center space-x-2 shadow-md"
                >
                  {actionLoading === "milestone" ? (
                    <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Dispatch Status Update</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </form>

          {/* International Airline & Cargo Details (International Departure Milestone) */}
          {milestoneUpdate.milestoneIndex === INTERNATIONAL_DEPARTURE_MILESTONE_INDEX && (
            <div className="pt-6 border-t border-gray-100">
              <InternationalFlightCard
                shipment={selectedShipment}
                allShipments={shipments}
                consolidatedGroups={consolidatedMawbGroups}
                savedInfo={getInternationalFlightInfo(selectedShipment.milestoneHistory)}
                isPreDepartureOnly={isFlightInfoPreDepartureOnly(selectedShipment.milestoneHistory)}
                saving={actionLoading === "flight-save"}
                removing={actionLoading === "flight-remove"}
                onSave={handleSaveInternationalFlight}
                onRemove={handleRemoveInternationalFlight}
              />
            </div>
          )}

          {/* Admin-Only Multi-Package / Carton Details Management */}
          <div className="pt-6 border-t border-gray-100">
            <PackageDimensionsCard
              trackingNumber={selectedShipment.trackingNumber}
              savedPackages={getShipmentPackages(selectedShipment.notifications)}
              saving={actionLoading === "pkg-save"}
              removing={actionLoading === "pkg-remove"}
              onSavePackages={handleSavePackages}
              onRemoveAll={handleRemovePackageDimensions}
            />
          </div>

          {/* Admin-Only Complete Receiver Delivery Address */}
          <div className="pt-6 border-t border-gray-100">
            <ReceiverAddressCard
              trackingNumber={selectedShipment.trackingNumber}
              receiverName={selectedShipment.receiverName}
              phoneNumber={selectedShipment.phoneNumber || ""}
              destinationCountry={selectedShipment.destinationCountry}
              savedAddress={getReceiverAddress(selectedShipment.notifications)}
              saving={actionLoading === "addr-save"}
              removing={actionLoading === "addr-remove"}
              onSave={handleSaveReceiverAddress}
              onRemove={handleRemoveReceiverAddress}
            />
          </div>

          {/* Admin-Only Sender Contact & Address Details */}
          <div className="pt-6 border-t border-gray-100">
            <SenderDetailsCard
              trackingNumber={selectedShipment.trackingNumber}
              senderName={selectedShipment.senderName}
              originCountry={selectedShipment.originCountry}
              savedDetails={getSenderDetails(selectedShipment.notifications)}
              saving={actionLoading === "sender-save"}
              removing={actionLoading === "sender-remove"}
              onSave={handleSaveSenderDetails}
              onRemove={handleRemoveSenderDetails}
            />
          </div>
        </div>
      )}

      {/* 3b. Consolidated MAWBs Panel */}
      {activeTab === "mawb" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5 animate-[fadeIn_0.2s_ease-out]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-100 pb-4">
            <div className="flex items-center space-x-2.5">
              <div className="h-9 w-9 rounded-lg bg-[#032B73] text-[#FFD700] flex items-center justify-center shrink-0">
                <Plane className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#032B73]">
                  Consolidated Airline Cargo (MAWB Records)
                </h3>
                <p className="text-xs text-gray-500">
                  Manage Master Air Waybill records shared across multiple customer Shipplix AWBs without duplicating cargo records.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold bg-blue-50 text-[#032B73] border border-blue-100 w-fit">
              {consolidatedMawbGroups.length} Consolidated Record{consolidatedMawbGroups.length === 1 ? "" : "s"}
            </span>
          </div>

          {consolidatedMawbGroups.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-gray-200 space-y-2">
              <Plane className="h-8 w-8 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-600">No consolidated MAWB records yet</p>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Open any shipment in the Fleet tab, go to Transit Status Control &rarr; International Departure, and save its airline and MAWB details to create or link a consolidated flight record.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {consolidatedMawbGroups.map((group) => {
                const trackUrl = getAirlineTrackingUrl(group.info);
                const confirmedCount = group.shipments.filter(
                  (s) =>
                    s.currentMilestoneIndex >= INTERNATIONAL_DEPARTURE_MILESTONE_INDEX &&
                    Boolean(getInternationalFlightInfo(s.milestoneHistory)?.departureConfirmed) &&
                    !isFlightInfoPreDepartureOnly(s.milestoneHistory)
                ).length;

                return (
                  <div
                    key={group.mawbKey}
                    className="rounded-xl border border-gray-200 bg-slate-50 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-gray-200 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-sm sm:text-base text-[#032B73]">
                            MAWB: {group.mawbNumber}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#032B73] text-[#FFD700] uppercase tracking-wider">
                            {group.displayAirlineName}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              confirmedCount === group.shipments.length
                                ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                : confirmedCount > 0
                                  ? "bg-blue-100 text-[#032B73] border-blue-200"
                                  : "bg-amber-100 text-amber-800 border-amber-200"
                            }`}
                          >
                            {confirmedCount}/{group.shipments.length} Departed &amp; Visible
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600 font-mono">
                          {group.flightNumber && <span>Flight: <strong>{group.flightNumber}</strong></span>}
                          {(group.originAirport || group.destinationAirport) && (
                            <span>
                              Route: <strong>{group.originAirport || "—"}</strong> &rarr;{" "}
                              <strong>{group.destinationAirport || "—"}</strong>
                            </span>
                          )}
                          {group.scheduledDepartureDate && (
                            <span>Sched: {formatFlightDate(group.scheduledDepartureDate)}</span>
                          )}
                          {group.actualDepartureDate && (
                            <span className="text-emerald-700 font-bold">
                              Departed: {formatFlightDate(group.actualDepartureDate)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {trackUrl && (
                          <a
                            href={trackUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center space-x-1 bg-white hover:bg-gray-100 border border-gray-300 text-[#032B73] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                          >
                            <span>Airline Cargo Site</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            selectForMilestoneUpdate(
                              group.shipments[0],
                              INTERNATIONAL_DEPARTURE_MILESTONE_INDEX
                            )
                          }
                          className="inline-flex items-center space-x-1 bg-[#FFD700] hover:bg-yellow-400 text-[#032B73] px-3 py-1.5 rounded-lg text-xs font-black transition-colors"
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>Edit Consolidated Flight</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider flex items-center space-x-1">
                        <Users className="h-3 w-3" />
                        <span>
                          Linked Shipplix AWBs ({group.shipments.length})
                        </span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {group.shipments.map((s) => (
                          <button
                            key={s.trackingNumber}
                            type="button"
                            onClick={() =>
                              selectForMilestoneUpdate(s, INTERNATIONAL_DEPARTURE_MILESTONE_INDEX)
                            }
                            className="inline-flex items-center space-x-1.5 bg-white hover:bg-blue-50 border border-gray-200 hover:border-[#032B73]/30 rounded-lg px-2.5 py-1.5 text-[11px] transition-colors"
                          >
                            <span className="font-mono font-bold text-[#032B73]">
                              {s.trackingNumber}
                            </span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-600">{s.receiverName}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. Security & Backups Panel */}
      {activeTab === "backups" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6 animate-[fadeIn_0.2s_ease-out]">
          <div>
            <h3 className="text-base font-bold text-[#032B73]">Server Backups & Security Diagnostics</h3>
            <p className="text-xs text-gray-500">Manage JSON-based persistence encryption status, automatic backups, and disaster recovery routines.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Backup Operations */}
            <div className="border border-gray-100 rounded-xl p-5 space-y-4 bg-slate-50">
              <h4 className="text-sm font-bold text-gray-900 font-mono uppercase tracking-wide flex items-center">
                <Database className="h-4.5 w-4.5 text-blue-600 mr-2" />
                Snapshot Routines
              </h4>
              
              <p className="text-xs text-gray-500 leading-normal">
                Executing a manual snapshot creates an encrypted, dated clone of your `shipments.json` database in the server `/backups/` system folder. Max 10 rotations.
              </p>

              <button
                id="btn-trigger-backup-now"
                onClick={handleTriggerBackup}
                disabled={actionLoading === "backup"}
                className="bg-[#032B73] hover:bg-blue-900 text-[#FFD700] font-black text-xs px-4 py-2.5 rounded-lg transition-all flex items-center space-x-1.5 shadow"
              >
                {actionLoading === "backup" ? <RefreshCw className="h-4 w-4 animate-spin" /> : <span>Execute Snapshot Backup</span>}
              </button>
            </div>

            {/* Encryption & Cyber Security Logs */}
            <div className="border border-gray-100 rounded-xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-gray-900 font-mono uppercase tracking-wide flex items-center">
                <Shield className="h-4.5 w-4.5 text-emerald-600 mr-2" />
                Encryption & Access Safeguards
              </h4>
              
              <div className="space-y-2 font-mono text-[11px] text-gray-500">
                <div className="flex justify-between border-b border-gray-100 pb-1.5">
                  <span>Database Format:</span>
                  <strong className="text-slate-800">Filesystem JSON Persistence</strong>
                </div>
                
                <div className="flex justify-between border-b border-gray-100 pb-1.5">
                  <span>SSL State:</span>
                  <strong className="text-emerald-600 flex items-center">
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                    HTTPS Strict Enabled
                  </strong>
                </div>

                <div className="flex justify-between border-b border-gray-100 pb-1.5">
                  <span>JWT Session State:</span>
                  <strong className="text-emerald-600">Encrypted Stateless Cookies</strong>
                </div>

                <div className="flex justify-between">
                  <span>Auto-Backup Interval:</span>
                  <strong className="text-slate-800">Every New Order Insertion</strong>
                </div>
              </div>
            </div>

          </div>

          {/* Simulated Backup logs */}
          <div className="border border-gray-100 rounded-xl p-5 space-y-3">
            <h4 className="text-xs font-mono font-bold text-gray-400 uppercase">LOGISTICS SECURE DIARY ACTIONS:</h4>
            <div className="bg-slate-900 text-slate-300 font-mono text-[10px] p-4 rounded-lg overflow-y-auto max-h-[150px] leading-relaxed space-y-1 border border-slate-950">
              <p className="text-slate-500">[2026-06-27 01:27:36] - SERVER - Shipplix Logistics Port 3000 online.</p>
              <p className="text-emerald-400">[2026-06-27 01:27:38] - SECURE - Loaded 4 records successfully from shipments.json.</p>
              <p className="text-blue-400">[2026-06-27 01:28:10] - AUTH - Session authorized token shipplix-jwt-token-hash-2026-admin-access for shipplixservices@gmail.com.</p>
              <p className="text-slate-500">[2026-06-27 01:28:15] - SYSTEM - Automatic background log rotations verified (Status: Green).</p>
            </div>
          </div>

        </div>
      )}

      {/* Printable Shipment Labels, Full Documents & Consolidated Manifest Suite */}
      {isAuthenticated && printPreviewOpen && selectedRecordsForExport.length > 0 && (
        <ShipmentPrintSuite
          mode={printSuiteMode}
          shipments={selectedRecordsForExport}
          adminEmail={adminUser?.email}
          onModeChange={setPrintSuiteMode}
          onClose={() => setPrintPreviewOpen(false)}
          onClearSelection={handleClearSelection}
        />
      )}

    </div>
  );
}
