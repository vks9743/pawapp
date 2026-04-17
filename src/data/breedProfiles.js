export const breedProfiles = [
  {
    id: "labrador-retriever",
    name: "Labrador Retriever",
    adultWeightKg: [25, 36],
    calorieFactor: 1.55,
    proteinTarget: "26-30%",
    notes: "Friendly medium-large breed that gains weight quickly with low activity."
  },
  {
    id: "golden-retriever",
    name: "Golden Retriever",
    adultWeightKg: [25, 34],
    calorieFactor: 1.5,
    proteinTarget: "26-30%",
    notes: "Often benefits from portion control and joint-supportive diets."
  },
  {
    id: "beagle",
    name: "Beagle",
    adultWeightKg: [9, 14],
    calorieFactor: 1.45,
    proteinTarget: "24-28%",
    notes: "Food-motivated breed with high obesity risk if free-fed."
  },
  {
    id: "german-shepherd",
    name: "German Shepherd",
    adultWeightKg: [22, 40],
    calorieFactor: 1.6,
    proteinTarget: "26-32%",
    notes: "Lean athletic profile with strong response to activity-level changes."
  },
  {
    id: "pomeranian",
    name: "Pomeranian",
    adultWeightKg: [1.8, 3.5],
    calorieFactor: 1.4,
    proteinTarget: "24-28%",
    notes: "Small body frame makes even minor weight gain clinically important."
  },
  {
    id: "shih-tzu",
    name: "Shih Tzu",
    adultWeightKg: [4.5, 8],
    calorieFactor: 1.4,
    proteinTarget: "24-28%",
    notes: "Toy breed that benefits from careful treat control and routine weigh-ins."
  },
  {
    id: "french-bulldog",
    name: "French Bulldog",
    adultWeightKg: [8, 14],
    calorieFactor: 1.35,
    proteinTarget: "24-28%",
    notes: "Compact build with high sensitivity to excess weight and heat."
  },
  {
    id: "indie-mixed",
    name: "Mixed / Indie Dog",
    adultWeightKg: [12, 24],
    calorieFactor: 1.5,
    proteinTarget: "24-30%",
    notes: "Default profile for mixed breeds; refine later with vet-validated local data."
  }
];

const growthStages = [
  { month: 2, ratio: 0.2 },
  { month: 4, ratio: 0.4 },
  { month: 6, ratio: 0.58 },
  { month: 9, ratio: 0.76 },
  { month: 12, ratio: 0.9 },
  { month: 18, ratio: 0.97 },
  { month: 24, ratio: 1 }
];

export function getBreedProfile(breedId) {
  return breedProfiles.find((breed) => breed.id === breedId) ?? breedProfiles.at(-1);
}

export function getIdealWeightRange(breedId, ageMonths) {
  const breed = getBreedProfile(breedId);
  const [adultMin, adultMax] = breed.adultWeightKg;
  const stage =
    growthStages.find((entry) => ageMonths <= entry.month) ?? growthStages.at(-1);
  const maturityRatio = ageMonths >= 24 ? 1 : stage.ratio;
  const seniorAdjustment = ageMonths >= 96 ? 0.96 : 1;

  return [
    Number((adultMin * maturityRatio * seniorAdjustment).toFixed(1)),
    Number((adultMax * maturityRatio * seniorAdjustment).toFixed(1))
  ];
}

export function getBreedGrowthSeries(breedId) {
  return growthStages.map((stage) => {
    const [minKg, maxKg] = getIdealWeightRange(breedId, stage.month);
    return {
      month: stage.month,
      minKg,
      maxKg,
      midKg: Number(((minKg + maxKg) / 2).toFixed(1))
    };
  });
}
