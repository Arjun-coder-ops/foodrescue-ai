import type {
  AlgorithmComparisonResult,
  CitySimulationSummary,
  FoodListing,
  MatchingCandidateResult,
  MatchingFactorScore,
  NgoOrganization,
} from "@/types";

const SAFETY_BUFFER_MINUTES = 25;

/** Computes remaining minutes until `expiresAt` relative to `referenceNowMs`. */
export function getRemainingSafeMinutes(
  expiresAt: string,
  referenceNowMs: number
): number {
  const diffMs = new Date(expiresAt).getTime() - referenceNowMs;
  return Math.max(0, Math.round(diffMs / 60000));
}

/** Deterministic distance & travel estimate between a listing district and NGO. */
function estimateRouteMetrics(
  listing: FoodListing,
  ngo: NgoOrganization
): { distanceKm: number; travelMinutes: number } {
  const baseKm = ngo.distanceKmFromHub ?? 2.4;
  const sameDistrict =
    listing.district.toLowerCase() === ngo.district.toLowerCase();
  const hashOffset =
    ((listing.id.charCodeAt(listing.id.length - 1) +
      ngo.id.charCodeAt(ngo.id.length - 1)) %
      7) *
    0.35;
  const distanceKm = Number(
    Math.max(0.8, (sameDistrict ? baseKm * 0.65 : baseKm) + hashOffset).toFixed(1)
  );
  const travelMinutes =
    ngo.estimatedTravelMinutes && sameDistrict
      ? Math.max(5, Math.round(ngo.estimatedTravelMinutes * 0.75))
      : Math.max(6, Math.round(distanceKm * 3.8 + 2));
  return { distanceKm, travelMinutes };
}

/**
 * Evaluates all candidate NGOs for a surplus food listing using a deterministic
 * 6-factor weighted scoring model with strict safety-buffer arrival exclusion.
 */
export function evaluateNgoMatchesForListing(
  listing: FoodListing,
  ngos: NgoOrganization[],
  options?: { referenceNowMs?: number; safetyBufferMinutes?: number }
): MatchingCandidateResult[] {
  const nowMs = options?.referenceNowMs ?? Date.now();
  const safetyBuffer = options?.safetyBufferMinutes ?? SAFETY_BUFFER_MINUTES;
  const remainingSafeMinutes = getRemainingSafeMinutes(listing.expiresAt, nowMs);

  const rawResults = ngos.map((ngo) => {
    const { distanceKm, travelMinutes } = estimateRouteMetrics(listing, ngo);
    const availableCapacity = Math.max(
      0,
      ngo.dailyMealCapacity - ngo.currentDemandMeals
    );
    const acceptanceRate = ngo.acceptanceRatePercent ?? 88;

    let exclusionReason: string | null = null;
    if (ngo.verificationStatus !== "verified") {
      exclusionReason =
        ngo.verificationStatus === "pending_review"
          ? "Organization verification still pending admin review."
          : "Organization is currently suspended from receiving offers.";
    } else if (remainingSafeMinutes <= safetyBuffer) {
      exclusionReason = `Remaining safe window (${remainingSafeMinutes} min) is at or below the ${safetyBuffer}-min safety buffer.`;
    } else if (travelMinutes > remainingSafeMinutes - safetyBuffer) {
      exclusionReason = `Estimated arrival (${travelMinutes} min) exceeds remaining safe window minus ${safetyBuffer}-min safety buffer.`;
    } else if (
      listing.storage === "hot_hold" &&
      !ngo.hotHoldingAvailable
    ) {
      exclusionReason =
        "Kitchen lacks certified hot-holding equipment for 63°C+ prepared food.";
    } else if (
      (listing.storage === "chilled" || listing.storage === "frozen") &&
      !ngo.coldStorageAvailable
    ) {
      exclusionReason =
        "Facility lacks cold-chain refrigeration for chilled or frozen food.";
    } else if (
      listing.dietaryPreference === "non_veg" &&
      ngo.acceptsNonVeg === false
    ) {
      exclusionReason =
        "NGO intake policy accepts vegetarian dishes only.";
    } else if (!ngo.acceptedCategories.includes(listing.category)) {
      exclusionReason = `NGO does not accept ${listing.category.replace(/_/g, " ")} batches.`;
    } else if (availableCapacity < Math.round(listing.estimatedMeals * 0.5)) {
      exclusionReason = `Remaining meal capacity (${availableCapacity}) cannot absorb at least 50% of batch (${listing.estimatedMeals} portions).`;
    }

    const distanceScore = Math.max(40, Math.min(100, Math.round(104 - distanceKm * 8.5)));
    const travelScore = Math.max(35, Math.min(100, Math.round(104 - travelMinutes * 2.2)));
    const capacityRatio =
      listing.estimatedMeals > 0
        ? Math.min(1.25, availableCapacity / listing.estimatedMeals)
        : 1;
    const capacityScore = Math.max(30, Math.min(100, Math.round(capacityRatio * 88)));
    const compatibilityScore =
      listing.dietaryPreference === "mixed" && ngo.acceptsNonVeg === false
        ? 78
        : exclusionReason
          ? 45
          : 98;
    const acceptanceScore = Math.max(50, Math.min(100, acceptanceRate));
    const safeSlack = Math.max(0, remainingSafeMinutes - travelMinutes - safetyBuffer);
    const safeWindowScore = Math.max(
      25,
      Math.min(100, Math.round(52 + Math.min(safeSlack, 90) * 0.52))
    );

    const factors: MatchingFactorScore[] = [
      {
        id: "distance",
        label: "Distance proximity",
        weightPercent: 20,
        score: distanceScore,
        detail: `${distanceKm.toFixed(1)} km route`,
      },
      {
        id: "travel_time",
        label: "Travel time",
        weightPercent: 20,
        score: travelScore,
        detail: `${travelMinutes} min ETA`,
      },
      {
        id: "capacity",
        label: "Available NGO capacity",
        weightPercent: 20,
        score: capacityScore,
        detail: `${availableCapacity} meals open`,
      },
      {
        id: "compatibility",
        label: "Food & thermal compatibility",
        weightPercent: 15,
        score: compatibilityScore,
        detail:
          listing.storage === "hot_hold"
            ? "Hot-hold verified"
            : "Storage verified",
      },
      {
        id: "acceptance_history",
        label: "Acceptance history",
        weightPercent: 10,
        score: acceptanceScore,
        detail: `${acceptanceRate}% historical SLA`,
      },
      {
        id: "safe_window",
        label: "Safe-use deadline margin",
        weightPercent: 15,
        score: safeWindowScore,
        detail: `${remainingSafeMinutes} min remaining`,
      },
    ];

    const overallScore = Number(
      factors
        .reduce((sum, f) => sum + (f.score * f.weightPercent) / 100, 0)
        .toFixed(1)
    );

    return {
      ngoId: ngo.id,
      ngoName: ngo.name,
      district: ngo.district,
      distanceKm,
      estimatedTravelMinutes: travelMinutes,
      availableCapacityMeals: availableCapacity,
      acceptanceRatePercent: acceptanceRate,
      eligible: exclusionReason === null,
      exclusionReason,
      overallScore,
      rank: null as number | null,
      factors,
    };
  });

  const eligibleSorted = rawResults
    .filter((r) => r.eligible)
    .sort((a, b) => b.overallScore - a.overallScore)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  const excludedSorted = rawResults
    .filter((r) => !r.eligible)
    .sort((a, b) => b.overallScore - a.overallScore);

  return [...eligibleSorted, ...excludedSorted];
}

/** Deterministic Mulberry32 PRNG for reproducible city simulation metrics. */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));
  }
  return Number(sorted[mid].toFixed(1));
}

/**
 * Executes a deterministic, reproducible simulation over 30 donors, 12 NGOs,
 * and 100 surplus listings comparing three dispatch algorithms.
 */
export function runDeterministicCitySimulation(): CitySimulationSummary {
  const rng = createSeededRng(20261218);

  const ngos = Array.from({ length: 12 }, (_, idx) => ({
    id: `sim-ngo-${idx + 1}`,
    x: rng() * 12,
    y: rng() * 12,
    capacityMeals: Math.round(120 + rng() * 240),
    acceptsHot: rng() > 0.15,
    acceptsNonVeg: rng() > 0.3,
    responseRate: 0.56 + rng() * 0.38,
    baseResponseMin: 2 + rng() * 5.5,
  }));

  const donors = Array.from({ length: 30 }, (_, idx) => ({
    id: `sim-donor-${idx + 1}`,
    x: rng() * 12,
    y: rng() * 12,
  }));

  const listings = Array.from({ length: 100 }, (_, idx) => {
    const donor = donors[idx % donors.length];
    const portions = Math.round(40 + rng() * 180);
    const isHot = rng() > 0.3;
    const isNonVeg = rng() > 0.65;
    const safeWindowMin = Math.round(45 + rng() * 135);
    return {
      id: `sim-lst-${idx + 1}`,
      x: donor.x,
      y: donor.y,
      portions,
      isHot,
      isNonVeg,
      safeWindowMin,
      rollOffset: rng(),
    };
  });

  // Strategy 1: Broadcast to all eligible NGOs simultaneously
  let broadcastMatched = 0;
  const broadcastTimes: number[] = [];
  const broadcastBuffers: number[] = [];

  // Strategy 2: Nearest compatible NGO only (no escalation)
  let nearestMatched = 0;
  const nearestTimes: number[] = [];
  const nearestBuffers: number[] = [];

  // Strategy 3: FoodRescue ranked matching + automatic 8-min escalation
  let rankedMatched = 0;
  const rankedTimes: number[] = [];
  const rankedBuffers: number[] = [];

  for (const lst of listings) {
    const candidates = ngos
      .map((ngo) => {
        const dist = Math.hypot(lst.x - ngo.x, lst.y - ngo.y);
        const travelMin = Math.round(dist * 2.8 + 4);
        const compatible =
          (!lst.isHot || ngo.acceptsHot) &&
          (!lst.isNonVeg || ngo.acceptsNonVeg) &&
          ngo.capacityMeals >= lst.portions * 0.6 &&
          travelMin <= lst.safeWindowMin - SAFETY_BUFFER_MINUTES;
        const score =
          100 -
          dist * 3.5 +
          ngo.responseRate * 18 +
          Math.min(1, ngo.capacityMeals / lst.portions) * 12;
        return { ngo, dist, travelMin, compatible, score };
      })
      .filter((c) => c.compatible);

    // 1. Broadcast: coordination latency & claim contention reduce timely match
    if (candidates.length > 0) {
      const collisionPenaltyMin = 7 + (lst.rollOffset * 14);
      const anyResponds = candidates.some(
        (c, cIdx) => ((lst.rollOffset * 13 + cIdx * 0.27) % 1) < c.ngo.responseRate
      );
      const fastestTravel = Math.min(...candidates.map((c) => c.travelMin));
      const totalElapsed = collisionPenaltyMin + fastestTravel;
      if (anyResponds && totalElapsed <= lst.safeWindowMin - 15) {
        broadcastMatched += 1;
        broadcastTimes.push(Number(collisionPenaltyMin.toFixed(1)));
        broadcastBuffers.push(lst.safeWindowMin - totalElapsed);
      }
    }

    // 2. Nearest only: single point of failure if nearest NGO misses SLA
    const byDistance = [...candidates].sort((a, b) => a.dist - b.dist);
    if (byDistance.length > 0) {
      const first = byDistance[0];
      const responded = lst.rollOffset < first.ngo.responseRate;
      if (
        responded &&
        first.ngo.baseResponseMin + first.travelMin <= lst.safeWindowMin - 15
      ) {
        nearestMatched += 1;
        nearestTimes.push(Number(first.ngo.baseResponseMin.toFixed(1)));
        nearestBuffers.push(
          lst.safeWindowMin - (first.ngo.baseResponseMin + first.travelMin)
        );
      }
    }

    // 3. FoodRescue ranked matching + automatic escalation (up to 3 hops @ 8 min SLA)
    const byScore = [...candidates].sort((a, b) => b.score - a.score);
    let elapsedMatchMin = 0;
    for (let rankIdx = 0; rankIdx < Math.min(3, byScore.length); rankIdx += 1) {
      const candidate = byScore[rankIdx];
      const attemptRoll = (lst.rollOffset + rankIdx * 0.37) % 1;
      const accepted = attemptRoll < candidate.ngo.responseRate;
      if (accepted) {
        const confirmMin = elapsedMatchMin + candidate.ngo.baseResponseMin;
        const totalMin = confirmMin + candidate.travelMin;
        if (totalMin <= lst.safeWindowMin - 15) {
          rankedMatched += 1;
          rankedTimes.push(Number(confirmMin.toFixed(1)));
          rankedBuffers.push(lst.safeWindowMin - totalMin);
        }
        break;
      }
      elapsedMatchMin += 8;
    }
  }

  const avg = (arr: number[]) =>
    arr.length === 0
      ? 0
      : Math.round(arr.reduce((sum, v) => sum + v, 0) / arr.length);

  const results: AlgorithmComparisonResult[] = [
    {
      strategyId: "broadcast",
      label: "Broadcast to every eligible NGO",
      shortLabel: "Broadcast All",
      totalListings: listings.length,
      matchedBeforeExpiry: broadcastMatched,
      unmatchedListings: listings.length - broadcastMatched,
      matchRatePercent: broadcastMatched,
      medianMatchMinutes: median(broadcastTimes),
      avgSafeBufferMinutes: avg(broadcastBuffers),
      description:
        "Simultaneous alerts create claim uncertainty and delayed confirmations as batches approach expiry.",
    },
    {
      strategyId: "nearest_only",
      label: "Nearest compatible NGO only",
      shortLabel: "Nearest Only",
      totalListings: listings.length,
      matchedBeforeExpiry: nearestMatched,
      unmatchedListings: listings.length - nearestMatched,
      matchRatePercent: nearestMatched,
      medianMatchMinutes: median(nearestTimes),
      avgSafeBufferMinutes: avg(nearestBuffers),
      description:
        "Fast when the nearest kitchen answers, but drops the batch whenever that NGO misses its response window.",
    },
    {
      strategyId: "foodrescue_ranked_escalation",
      label: "FoodRescue ranked matching + auto escalation",
      shortLabel: "Ranked + Escalation",
      totalListings: listings.length,
      matchedBeforeExpiry: rankedMatched,
      unmatchedListings: listings.length - rankedMatched,
      matchRatePercent: rankedMatched,
      medianMatchMinutes: median(rankedTimes),
      avgSafeBufferMinutes: avg(rankedBuffers),
      description:
        "Scores capacity, route time, and acceptance SLA first, then auto-escalates unanswered offers in 8-minute hops.",
    },
  ];

  return {
    donorCount: donors.length,
    ngoCount: ngos.length,
    listingCount: listings.length,
    seedLabel: "Deterministic simulation (seed #20261218)",
    results,
  };
}
