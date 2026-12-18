import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import ngoKitchenImg from "@/assets/ngo-kitchen.jpg";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import type {
  AdminReviewRecord,
  EscalationWorkflowState,
  FoodListing,
  NgoOrganization,
  Pickup,
  RescueOffer,
  VoiceExtractionPreview,
} from "@/types";

const FUTURE = (minutesFromNow: number): string =>
  new Date(Date.now() + minutesFromNow * 60_000).toISOString();

const PAST = (minutesAgo: number): string =>
  new Date(Date.now() - minutesAgo * 60_000).toISOString();

/**
 * Generates deterministic future-anchored initial demo records so countdowns,
 * matching windows, and escalations behave consistently on first launch.
 */
export function buildInitialDemoState(): {
  listings: FoodListing[];
  ngos: NgoOrganization[];
  offers: RescueOffer[];
  pickups: Pickup[];
  escalations: Record<string, EscalationWorkflowState>;
  adminReviews: AdminReviewRecord[];
  completedImpactBonus: {
    meals: number;
    weightKg: number;
    pickups: number;
  };
} {
  const listings: FoodListing[] = [
    {
      id: "lst-vad-200",
      title: "Wedding Vegetable & Chicken Biryani Trays",
      description:
        "200 surplus plates of freshly cooked saffron biryani (120 veg, 80 non-veg) packed in sealed stainless chafing pans after Vadodara reception dinner.",
      donorId: "donor-vad-01",
      donorName: "Royal Orchid Banquet Caterers",
      donorVenueType: "caterer",
      category: "prepared_hot_meals",
      storage: "hot_hold",
      dietaryTags: ["halal"],
      dietaryPreference: "mixed",
      allergens: ["Dairy (ghee, raita)", "Tree nuts (cashew garnish)"],
      quantityKg: 68.0,
      estimatedMeals: 200,
      packagingSummary: "8 full sealed stainless gastro pans",
      targetTempCelsius: "65°C – 70°C",
      pickupAddress: "R.C. Dutt Road, Alkapuri, Vadodara",
      district: "Alkapuri",
      pickupInstructions:
        "Enter via Banquet Service Gate 2; ask Chef Vikram for Batch #FR-2048.",
      preparedAt: PAST(55),
      pickupWindowStart: FUTURE(15),
      pickupWindowEnd: FUTURE(75),
      expiresAt: FUTURE(145),
      status: "matched",
      aiUrgencyScore: 95,
      imageUrl: heroKitchenImg,
      donorOtp: "482916",
      ngoOtp: "915402",
      flaggedReason: null,
      createdAt: PAST(18),
    },
    {
      id: "lst-101",
      title: "Braised Herb Chicken & Root Vegetable Trays",
      description:
        "Unserved banquet hotel pans held in commercial warmers after evening corporate summit.",
      donorId: "donor-01",
      donorName: "The Alpine Grand Hotel",
      donorVenueType: "hotel",
      category: "prepared_hot_meals",
      storage: "hot_hold",
      dietaryTags: ["halal", "gluten_free", "nut_free"],
      dietaryPreference: "non_veg",
      allergens: ["None declared"],
      quantityKg: 42.5,
      estimatedMeals: 115,
      packagingSummary: "6 full stainless GN 1/1 gastro pans (foil-sealed)",
      targetTempCelsius: "65°C – 70°C",
      pickupAddress: "480 Summit Ave, Loading Bay B",
      district: "Fatehgunj",
      pickupInstructions: "Security desk issues loading dock pass on arrival.",
      preparedAt: PAST(45),
      pickupWindowStart: FUTURE(10),
      pickupWindowEnd: FUTURE(70),
      expiresAt: FUTURE(130),
      status: "pickup_scheduled",
      aiUrgencyScore: 94,
      imageUrl: ngoKitchenImg,
      donorOtp: "731204",
      ngoOtp: "558910",
      flaggedReason: null,
      createdAt: PAST(40),
    },
    {
      id: "lst-102",
      title: "Roasted Butternut Soup & Sourdough Loaves",
      description:
        "Freshly prepared kettle soup in sealed Cambro containers plus uncut artisan loaves.",
      donorId: "donor-02",
      donorName: "Hearthstone Event Catering",
      donorVenueType: "caterer",
      category: "prepared_hot_meals",
      storage: "hot_hold",
      dietaryTags: ["vegetarian"],
      dietaryPreference: "veg",
      allergens: ["Wheat (in loaves)"],
      quantityKg: 31.0,
      estimatedMeals: 84,
      packagingSummary: "3 insulated Cambro carriers + 2 bakery crates",
      targetTempCelsius: "64°C+",
      pickupAddress: "112 Pier Way, Suite 4",
      district: "Sayajigunj",
      pickupInstructions: "Call kitchen supervisor 5 minutes prior to arrival.",
      preparedAt: PAST(35),
      pickupWindowStart: FUTURE(20),
      pickupWindowEnd: FUTURE(90),
      expiresAt: FUTURE(165),
      status: "available",
      aiUrgencyScore: 88,
      imageUrl: winterHandoffImg,
      donorOtp: "602481",
      ngoOtp: "394812",
      flaggedReason: null,
      createdAt: PAST(25),
    },
    {
      id: "lst-103",
      title: "Chilled Yogurt Cups, Milk Cartons & Cut Fruit",
      description:
        "Sealed breakfast buffet surplus stored in walk-in cooler with intact cold chain.",
      donorId: "donor-03",
      donorName: "Civic Convention Pavilion",
      donorVenueType: "event_organizer",
      category: "dairy_chilled",
      storage: "chilled",
      dietaryTags: ["vegetarian", "gluten_free", "nut_free"],
      dietaryPreference: "veg",
      allergens: ["Milk"],
      quantityKg: 28.4,
      estimatedMeals: 72,
      packagingSummary: "4 lidded food-grade insulated totes",
      targetTempCelsius: "2°C – 4°C",
      pickupAddress: "900 Civic Plaza, Gate 3",
      district: "Raopura",
      pickupInstructions: "Cold storage bay on ground floor east wing.",
      preparedAt: PAST(90),
      pickupWindowStart: FUTURE(30),
      pickupWindowEnd: FUTURE(120),
      expiresAt: FUTURE(360),
      status: "available",
      aiUrgencyScore: 76,
      donorOtp: "118293",
      ngoOtp: "847261",
      flaggedReason: null,
      createdAt: PAST(70),
    },
    {
      id: "lst-105",
      title: "Steamed Rice, Dal Tadka & Seasonal Sabzi",
      description:
        "Unused hostel mess trays packed into shallow thermal pans and delivered before evening deadline.",
      donorId: "donor-05",
      donorName: "Navrachana University Hostel Mess",
      donorVenueType: "caterer",
      category: "prepared_hot_meals",
      storage: "hot_hold",
      dietaryTags: ["vegetarian", "nut_free"],
      dietaryPreference: "veg",
      allergens: ["None declared"],
      quantityKg: 54.0,
      estimatedMeals: 145,
      packagingSummary: "8 deep hotel pans in thermal sleeves",
      targetTempCelsius: "66°C+",
      pickupAddress: "310 Riverfront Blvd",
      district: "Fatehgunj",
      preparedAt: PAST(180),
      pickupWindowStart: PAST(120),
      pickupWindowEnd: PAST(60),
      expiresAt: PAST(15),
      status: "rescued",
      aiUrgencyScore: 97,
      donorOtp: "294810",
      ngoOtp: "664120",
      flaggedReason: null,
      createdAt: PAST(160),
    },
    {
      id: "lst-106",
      title: "Afternoon Tea Sandwiches & Paneer Wraps",
      description:
        "Unclaimed conference snack trays whose ambient holding window elapsed before pickup dispatch.",
      donorId: "donor-04",
      donorName: "Linden Street Bistro & Bakery",
      donorVenueType: "restaurant",
      category: "bakery_pastry",
      storage: "ambient",
      dietaryTags: ["vegetarian"],
      dietaryPreference: "veg",
      allergens: ["Wheat", "Dairy"],
      quantityKg: 14.0,
      estimatedMeals: 45,
      packagingSummary: "4 sealed catering boxes",
      targetTempCelsius: "16°C – 20°C",
      pickupAddress: "24 Linden St, Rear Alley",
      district: "Manjalpur",
      preparedAt: PAST(320),
      pickupWindowStart: PAST(240),
      pickupWindowEnd: PAST(120),
      expiresAt: PAST(25),
      status: "expired",
      aiUrgencyScore: 52,
      donorOtp: "990142",
      ngoOtp: "381920",
      flaggedReason: "Expired before courier dispatch; blocked from distribution.",
      createdAt: PAST(300),
    },
  ];

  const ngos: NgoOrganization[] = [
    {
      id: "ngo-vad-1",
      name: "Seva Ashram Trust",
      type: "winter_shelter",
      verificationStatus: "verified",
      district: "Raopura",
      address: "18 Palace Road, Raopura, Vadodara",
      coordinatorName: "Meera Deshmukh",
      coordinatorPhone: "+91 98250 11420",
      dailyMealCapacity: 400,
      currentDemandMeals: 160,
      coldStorageAvailable: true,
      hotHoldingAvailable: true,
      acceptedCategories: [
        "prepared_hot_meals",
        "bakery_pastry",
        "fresh_produce",
      ],
      activeWinterPrograms: ["Night Shelter Supper", "Senior Care Kitchen"],
      acceptsNonVeg: true,
      acceptanceRatePercent: 78,
      distanceKmFromHub: 1.8,
      estimatedTravelMinutes: 7,
      submittedDocuments: ["80G Trust Registration (Demo)", "FSSAI Kitchen Hygiene (Demo)"],
      reviewNote: "Verified for hot-hold and mixed dietary intake.",
    },
    {
      id: "ngo-vad-2",
      name: "Akshay Patra Community Kitchen",
      type: "community_kitchen",
      verificationStatus: "verified",
      district: "Fatehgunj",
      address: "42 Station Road, Fatehgunj, Vadodara",
      coordinatorName: "Priya Nair",
      coordinatorPhone: "+91 98251 33910",
      dailyMealCapacity: 550,
      currentDemandMeals: 230,
      coldStorageAvailable: true,
      hotHoldingAvailable: true,
      acceptedCategories: [
        "prepared_hot_meals",
        "fresh_produce",
        "dairy_chilled",
        "bakery_pastry",
      ],
      activeWinterPrograms: ["Evening Community Meal", "Hospital Attendant Tiffins"],
      acceptsNonVeg: true,
      acceptanceRatePercent: 95,
      distanceKmFromHub: 2.4,
      estimatedTravelMinutes: 9,
      submittedDocuments: ["Trust Deed (Demo)", "Commercial Kitchen Permit (Demo)"],
      reviewNote: "High SLA reliability (95% on-time confirmations).",
    },
    {
      id: "ngo-vad-3",
      name: "Navjeevan Shelter Home",
      type: "youth_center",
      verificationStatus: "verified",
      district: "Sayajigunj",
      address: "71 University Road, Sayajigunj, Vadodara",
      coordinatorName: "Sofia Alvarez",
      coordinatorPhone: "+91 98252 64018",
      dailyMealCapacity: 280,
      currentDemandMeals: 130,
      coldStorageAvailable: true,
      hotHoldingAvailable: true,
      acceptedCategories: [
        "prepared_hot_meals",
        "dairy_chilled",
        "fresh_produce",
        "bakery_pastry",
      ],
      activeWinterPrograms: ["Youth Evening Meal", "Morning Milk Drive"],
      acceptsNonVeg: false,
      acceptanceRatePercent: 89,
      distanceKmFromHub: 3.1,
      estimatedTravelMinutes: 12,
      submittedDocuments: ["NGO Darpan ID (Demo)", "Cold Storage Inspection (Demo)"],
      reviewNote: "Vegetarian-only kitchen policy.",
    },
    {
      id: "ngo-04",
      name: "Baroda Regional Food Bank",
      type: "food_bank",
      verificationStatus: "pending_review",
      district: "Manjalpur",
      address: "1400 GIDC Freight Way, Manjalpur, Vadodara",
      coordinatorName: "Hannah Lindqvist",
      coordinatorPhone: "+91 98254 99312",
      dailyMealCapacity: 650,
      currentDemandMeals: 220,
      coldStorageAvailable: true,
      hotHoldingAvailable: false,
      acceptedCategories: ["fresh_produce", "dairy_chilled", "packaged_pantry"],
      activeWinterPrograms: ["Regional Cold-Hub Distribution"],
      acceptsNonVeg: false,
      acceptanceRatePercent: 84,
      distanceKmFromHub: 5.8,
      estimatedTravelMinutes: 21,
      submittedDocuments: ["Charity Commissioner Cert (Demo)", "Cold-Room Log (Demo)"],
      reviewNote: "Awaiting admin verification of cold-room calibration certificate.",
    },
  ];

  const offers: RescueOffer[] = [
    {
      id: "ofr-vad-1",
      listingId: "lst-vad-200",
      listingTitle: "Wedding Vegetable & Chicken Biryani Trays",
      donorName: "Royal Orchid Banquet Caterers",
      ngoId: "ngo-vad-1",
      ngoName: "Seva Ashram Trust",
      requestedMeals: 200,
      proposedPickupTime: FUTURE(25),
      distanceKm: 1.8,
      aiMatchScore: 93.4,
      matchFactors: [
        { label: "Distance (1.8 km)", score: 96 },
        { label: "Hot-hold compatible", score: 98 },
        { label: "Capacity (240 open)", score: 95 },
      ],
      status: "pending",
      notes: "Primary AI offer active — awaiting NGO #1 response within 8-minute SLA.",
      createdAt: PAST(6),
    },
    {
      id: "ofr-301",
      listingId: "lst-101",
      listingTitle: "Braised Herb Chicken & Root Vegetable Trays",
      donorName: "The Alpine Grand Hotel",
      ngoId: "ngo-vad-2",
      ngoName: "Akshay Patra Community Kitchen",
      requestedMeals: 115,
      proposedPickupTime: FUTURE(18),
      distanceKm: 1.4,
      aiMatchScore: 96.2,
      matchFactors: [
        { label: "Distance (1.4 km)", score: 98 },
        { label: "Hot-hold match", score: 97 },
        { label: "Acceptance SLA (95%)", score: 95 },
      ],
      status: "accepted",
      notes: "Warming cabinet ready at Fatehgunj receiving bay.",
      createdAt: PAST(25),
    },
    {
      id: "ofr-302",
      listingId: "lst-102",
      listingTitle: "Roasted Butternut Soup & Sourdough Loaves",
      donorName: "Hearthstone Event Catering",
      ngoId: "ngo-vad-3",
      ngoName: "Navjeevan Shelter Home",
      requestedMeals: 84,
      proposedPickupTime: FUTURE(35),
      distanceKm: 2.3,
      aiMatchScore: 91.5,
      matchFactors: [
        { label: "Vegetarian fit", score: 100 },
        { label: "Capacity (150 open)", score: 94 },
        { label: "Distance (2.3 km)", score: 89 },
      ],
      status: "recommended",
      notes: "Can receive into soup kettles immediately upon arrival.",
      createdAt: PAST(12),
    },
    {
      id: "ofr-303",
      listingId: "lst-103",
      listingTitle: "Chilled Yogurt Cups, Milk Cartons & Cut Fruit",
      donorName: "Civic Convention Pavilion",
      ngoId: "ngo-vad-2",
      ngoName: "Akshay Patra Community Kitchen",
      requestedMeals: 72,
      proposedPickupTime: FUTURE(45),
      distanceKm: 2.6,
      aiMatchScore: 89.4,
      matchFactors: [
        { label: "Walk-in cooler", score: 95 },
        { label: "Capacity fit", score: 92 },
        { label: "Distance (2.6 km)", score: 85 },
      ],
      status: "recommended",
      createdAt: PAST(10),
    },
  ];

  const pickups: Pickup[] = [
    {
      id: "pkp-501",
      offerId: "ofr-301",
      listingId: "lst-101",
      listingTitle: "Braised Herb Chicken & Root Vegetable Trays",
      donorName: "The Alpine Grand Hotel",
      donorAddress: "480 Summit Ave, Loading Bay B",
      ngoName: "Akshay Patra Community Kitchen",
      ngoAddress: "42 Station Road, Fatehgunj, Vadodara",
      courierName: "Rohan Patel",
      courierPhone: "+91 98253 77341",
      vehicleLabel: "Van #04 — Dual-Zone Thermal",
      temperatureMode: "insulated_hot",
      recordedTempCelsius: 67.2,
      distanceKm: 1.4,
      etaMinutes: 9,
      scheduledWindowStart: FUTURE(10),
      scheduledWindowEnd: FUTURE(60),
      estimatedMeals: 115,
      status: "en_route_donor",
      instructions: "Collect 6 foil-sealed GN pans at Loading Bay B; verify 6-digit Donor OTP.",
      checkpoints: [
        { id: "cp-1", label: "Volunteer assigned", timestamp: "19:22", completed: true },
        { id: "cp-2", label: "Donor Pickup OTP verified", timestamp: null, completed: false },
        { id: "cp-3", label: "NGO Delivery OTP & photo proof", timestamp: null, completed: false },
      ],
      deliveryProof: {
        pickupOtpCode: "731204",
        pickupVerifiedAt: null,
        deliveryOtpCode: "558910",
        deliveryVerifiedAt: null,
        photoDataUrl: null,
        photoFileName: null,
        notes: "",
      },
    },
    {
      id: "pkp-503",
      offerId: "ofr-300",
      listingId: "lst-105",
      listingTitle: "Steamed Rice, Dal Tadka & Seasonal Sabzi",
      donorName: "Navrachana University Hostel Mess",
      donorAddress: "310 Riverfront Blvd",
      ngoName: "Akshay Patra Community Kitchen",
      ngoAddress: "42 Station Road, Fatehgunj, Vadodara",
      courierName: "Tariq Mansoor",
      courierPhone: "+91 98259 18204",
      vehicleLabel: "Van #01 — Insulated Hot-Hold",
      temperatureMode: "insulated_hot",
      recordedTempCelsius: 66.8,
      distanceKm: 2.2,
      etaMinutes: 0,
      scheduledWindowStart: PAST(90),
      scheduledWindowEnd: PAST(40),
      estimatedMeals: 145,
      status: "delivered",
      instructions: "Completed evening hostel mess rescue.",
      checkpoints: [
        { id: "cp-1", label: "Volunteer assigned", timestamp: "18:05", completed: true },
        { id: "cp-2", label: "Donor Pickup OTP verified", timestamp: "18:24", completed: true },
        { id: "cp-3", label: "NGO Delivery OTP & photo proof", timestamp: "18:47", completed: true },
      ],
      deliveryProof: {
        pickupOtpCode: "294810",
        pickupVerifiedAt: "18:24",
        deliveryOtpCode: "664120",
        deliveryVerifiedAt: "18:47",
        photoDataUrl: ngoKitchenImg,
        photoFileName: "fatehgunj-handoff.jpg",
        notes: "Delivered at 66.8°C inside sealed gastro pans.",
      },
    },
  ];

  const escalations: Record<string, EscalationWorkflowState> = {
    "lst-vad-200": {
      listingId: "lst-vad-200",
      status: "awaiting_ngo_response",
      currentRankIndex: 0,
      currentNgoId: "ngo-vad-1",
      currentNgoName: "Seva Ashram Trust",
      offerTimeoutSeconds: 480,
      remainingOfferSeconds: 412,
      candidateNgoIds: ["ngo-vad-1", "ngo-vad-2"],
      nextCandidateReason:
        "Akshay Patra Community Kitchen (Fatehgunj) is ranked #2 with 320 open meal capacity and 95% historical acceptance SLA.",
      events: [
        {
          id: "evt-vad-1",
          listingId: "lst-vad-200",
          timestampLabel: "T+00:00",
          eventType: "listing_created",
          title: "Food listing created (200 biryani plates)",
          detail:
            "Royal Orchid Banquet Caterers confirmed AI-extracted food details and safe-use deadline.",
        },
        {
          id: "evt-vad-2",
          listingId: "lst-vad-200",
          timestampLabel: "T+00:02",
          eventType: "ngos_ranked",
          title: "2 eligible NGOs ranked (1 excluded by policy/buffer)",
          detail:
            "Seva Ashram Trust (#1) and Akshay Patra Community Kitchen (#2) qualified; Navjeevan Shelter Home excluded (veg-only policy).",
        },
        {
          id: "evt-vad-3",
          listingId: "lst-vad-200",
          timestampLabel: "T+00:04",
          eventType: "offer_dispatched",
          ngoId: "ngo-vad-1",
          ngoName: "Seva Ashram Trust",
          title: "Offer dispatched to NGO #1: Seva Ashram Trust",
          detail:
            "8-minute confirmation SLA started. Automatic escalation queued for Akshay Patra if unanswered.",
        },
      ],
    },
    "lst-101": {
      listingId: "lst-101",
      status: "accepted",
      currentRankIndex: 1,
      currentNgoId: "ngo-vad-2",
      currentNgoName: "Akshay Patra Community Kitchen",
      offerTimeoutSeconds: 480,
      remainingOfferSeconds: 0,
      candidateNgoIds: ["ngo-vad-1", "ngo-vad-2"],
      nextCandidateReason:
        "Accepted by NGO #2 after NGO #1 timed out; volunteer Rohan Patel assigned.",
      events: [
        {
          id: "evt-101-1",
          listingId: "lst-101",
          timestampLabel: "T+00:00",
          eventType: "listing_created",
          title: "Food listing created (115 meals)",
          detail: "The Alpine Grand Hotel published 6 sealed gastro pans.",
        },
        {
          id: "evt-101-2",
          listingId: "lst-101",
          timestampLabel: "T+08:00",
          eventType: "timeout_expired",
          ngoId: "ngo-vad-1",
          ngoName: "Seva Ashram Trust",
          title: "NGO #1 did not respond within 8-minute SLA",
          detail: "Offer locked automatically to prevent duplicate claims.",
        },
        {
          id: "evt-101-3",
          listingId: "lst-101",
          timestampLabel: "T+08:01",
          eventType: "offer_escalated",
          ngoId: "ngo-vad-2",
          ngoName: "Akshay Patra Community Kitchen",
          title: "Escalated to NGO #2: Akshay Patra Community Kitchen",
          detail: "Offer routed automatically based on 95% SLA and 320 open meal capacity.",
        },
        {
          id: "evt-101-4",
          listingId: "lst-101",
          timestampLabel: "T+08:39",
          eventType: "offer_accepted",
          ngoId: "ngo-vad-2",
          ngoName: "Akshay Patra Community Kitchen",
          title: "Offer accepted & volunteer dispatched",
          detail: "Volunteer Rohan Patel assigned with dual-OTP checkpoints.",
        },
      ],
    },
  };

  const adminReviews: AdminReviewRecord[] = [
    {
      id: "rev-01",
      ngoId: "ngo-vad-2",
      ngoName: "Akshay Patra Community Kitchen",
      decision: "verified",
      reviewerName: "Admin Review Queue (Demo)",
      timestamp: "2 days ago",
      note: "Commercial kitchen permit and insulated holding capacity verified.",
    },
    {
      id: "rev-02",
      ngoId: "ngo-vad-1",
      ngoName: "Seva Ashram Trust",
      decision: "verified",
      reviewerName: "Admin Review Queue (Demo)",
      timestamp: "5 days ago",
      note: "80G certificate and FSSAI compliance log approved.",
    },
  ];

  return {
    listings,
    ngos,
    offers,
    pickups,
    escalations,
    adminReviews,
    completedImpactBonus: {
      meals: 0,
      weightKg: 0,
      pickups: 0,
    },
  };
}

/**
 * Simulated Amazon Transcribe + Bedrock AI extraction adapter.
 * Parses natural-language donor descriptions into structured FoodListing fields.
 */
export function simulateVoiceAndAiExtraction(
  transcriptInput: string
): VoiceExtractionPreview {
  const clean = transcriptInput.trim();
  const lower = clean.toLowerCase();

  const plateMatch = clean.match(/(\d+)\s*(plates|portions|meals|servings|trays)/i);
  const kgMatch = clean.match(/(\d+(?:\.\d+)?)\s*(kg|kilograms?)/i);
  const estimatedMeals = plateMatch ? Math.min(2000, Math.max(10, Number(plateMatch[1]))) : 120;
  const quantityKg = kgMatch
    ? Number(kgMatch[1])
    : Number((estimatedMeals * 0.34).toFixed(1));

  const hasVeg = /\bveg(etarian)?\b/i.test(lower);
  const hasNonVeg = /\bnon[- ]?veg|chicken|mutton|fish|egg\b/i.test(lower);
  const dietaryPreference =
    hasVeg && hasNonVeg ? "mixed" : hasNonVeg ? "non_veg" : "veg";

  const isChilled = /\b(yogurt|milk|dairy|salad|chilled|cold|fruit)\b/i.test(lower);
  const isBakery = /\b(bread|loaf|loaves|bakery|pastry|croissant|rolls)\b/i.test(lower);

  const storage = isChilled ? "chilled" : isBakery ? "ambient" : "hot_hold";
  const category = isChilled
    ? "dairy_chilled"
    : isBakery
      ? "bakery_pastry"
      : "prepared_hot_meals";

  const title = lower.includes("biryani")
    ? "Wedding Surplus Biryani Trays"
    : lower.includes("soup")
      ? "Prepared Kitchen Soup & Bread"
      : lower.includes("dal") || lower.includes("rice")
        ? "Prepared Rice, Dal & Curry Trays"
        : clean.length > 0
          ? clean.slice(0, 54)
          : "Prepared Surplus Meal Batch";

  const prepTimeMatch = clean.match(/(?:at|cooked at|prepared at)\s*([0-9: ]+(?:am|pm)?)/i);
  const preparationTimeText = prepTimeMatch ? prepTimeMatch[1].trim() : "19:00";

  return {
    transcript: clean,
    title,
    description: `${clean} (Extracted from donor input via simulated AI parser; verify before publishing.)`,
    quantityKg,
    estimatedMeals,
    dietaryPreference,
    category,
    storage,
    dietaryTags:
      dietaryPreference === "veg" ? ["vegetarian"] : ["halal"],
    allergens: lower.includes("biryani")
      ? ["Dairy (ghee)", "Tree nuts (cashew)"]
      : ["Review ingredients at kitchen"],
    preparationTimeText,
    safeWindowHours: storage === "hot_hold" ? 2.5 : storage === "chilled" ? 6 : 8,
    confidenceLabel: "Simulated AI extraction — review and edit before submit",
  };
}

/**
 * AWS Integration Boundary Contract (Phase 3 ready):
 * - Auth: Amazon Cognito (JWT + role groups: donor, ngo, courier, admin)
 * - API: Amazon API Gateway + AWS Lambda (REST/WebSocket)
 * - Persistence: Amazon DynamoDB
 * - Escalation Orchestration: AWS Step Functions + EventBridge timers + SNS alerts
 * - Media & Voice: Amazon S3 pre-signed URLs + Amazon Transcribe + Amazon Bedrock
 */
export const AWS_INTEGRATION_BOUNDARIES = [
  { area: "Authentication", target: "Amazon Cognito User Pools & Role Groups", status: "Simulated local role switcher" },
  { area: "Listings & Offers API", target: "API Gateway + Lambda + DynamoDB", status: "In-memory + localStorage demo adapter" },
  { area: "Voice & Photo Extraction", target: "Amazon S3 + Transcribe + Bedrock / Strands", status: "Simulated client-side parser" },
  { area: "Offer Escalation", target: "AWS Step Functions + EventBridge + SNS", status: "Deterministic frontend workflow simulator" },
  { area: "OTP & Photo Proof", target: "Lambda OTP verification + S3 upload", status: "Client-side UI prototype only" },
] as const;
