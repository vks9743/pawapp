import { getBreedGrowthSeries, getBreedProfile, getIdealWeightRange } from "../data/breedProfiles";

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function getLifeStage(ageMonths) {
  if (ageMonths < 12) return "Puppy";
  if (ageMonths < 84) return "Adult";
  return "Senior";
}

export function scoreMetadataLayer({ breedId, ageMonths, weightKg }) {
  const [idealMin, idealMax] = getIdealWeightRange(breedId, ageMonths);
  const idealMid = (idealMin + idealMax) / 2;
  const spread = Math.max((idealMax - idealMin) / 2, idealMid * 0.08, 0.5);
  const deviation = (weightKg - idealMid) / spread;
  const rawScore = 5 + deviation * 1.5;
  const score = Number(clamp(rawScore, 1, 9).toFixed(1));

  return {
    score,
    idealMin,
    idealMax,
    idealMid: Number(idealMid.toFixed(1)),
    deviationKg: Number((weightKg - idealMid).toFixed(1)),
    summary:
      weightKg < idealMin
        ? "Weight is below the expected range for this breed and age."
        : weightKg > idealMax
          ? "Weight is above the expected range for this breed and age."
          : "Weight sits inside the expected breed-adjusted range."
  };
}

export function scoreOwnerLayer(answers) {
  const q1Map = {
    underweight: 3.5,
    normal: 5,
    overweight: 7
  };

  const base = q1Map[answers.perceivedCondition] ?? 5;
  const mobilityShift = answers.reluctantMobility === "yes" ? 0.8 : 0;
  const leanShift = answers.recentlyLean === "yes" ? -0.9 : 0;
  const score = Number(clamp(base + mobilityShift + leanShift, 1, 9).toFixed(1));

  return {
    score,
    summary:
      answers.perceivedCondition === "normal"
        ? "Owner-reported signs mostly support a neutral body condition."
        : "Owner-reported signs shift the score toward a non-ideal condition."
  };
}

export function combineScores({ metadataScore, imageScore, ownerScore }) {
  const weighted = imageScore * 0.65 + metadataScore * 0.2 + ownerScore * 0.15;
  const rounded = Number(clamp(weighted, 1, 9).toFixed(1));
  return {
    value: rounded,
    label: getBcsLabel(rounded),
    interpretation: getBcsInterpretation(rounded)
  };
}

export function getBcsLabel(score) {
  if (score <= 3.5) return "Underweight";
  if (score < 4.8) return "Slightly lean";
  if (score <= 5.5) return "Ideal";
  if (score < 7.2) return "Overweight";
  return "Obese risk";
}

export function getBcsInterpretation(score) {
  if (score <= 3.5) {
    return "The profile suggests your dog may be too lean and could benefit from a veterinary nutrition review.";
  }
  if (score < 4.8) {
    return "The score is a little below ideal. A mild calorie increase and muscle-supportive activity may help.";
  }
  if (score <= 5.5) {
    return "The combined signals land near the healthy ideal range for body condition.";
  }
  if (score < 7.2) {
    return "The score trends above ideal, so portion review and activity adjustments are worth considering.";
  }
  return "The combined signals suggest excessive body fat. A structured weight-loss plan with vet oversight is recommended.";
}

export function calculateEnergy({ breedId, ageMonths, weightKg, finalScore }) {
  const breed = getBreedProfile(breedId);
  const rer = 70 * Math.pow(weightKg, 0.75);
  const isAdult = ageMonths > 9;
  const lifeStage = isAdult ? (ageMonths >= 84 ? "Senior" : "Adult") : "Growth";
  const growthDer = ageMonths <= 4 ? rer * 3 : rer * 2;
  const neuteredAdultDer = rer * 1.6;
  const intactAdultDer = rer * 1.8;
  const weightLossDer = rer * 1;
  const obeseProneDer = rer * 1.4;

  let recommendedDer = isAdult ? neuteredAdultDer : growthDer;
  let recommendationLabel = ageMonths <= 4 ? "Growth daily energy requirement" : "Growth daily energy requirement";
  let recommendationReason = ageMonths <= 4 ? "Puppy up to 4 months" : "Growing dog over 4 months";

  if (isAdult) {
    recommendationLabel = "Maintenance daily energy requirement";
    recommendationReason = "Normal neutered adult";
  }

  if (isAdult && finalScore >= 6.8) {
    recommendedDer = weightLossDer;
    recommendationLabel = "Weight-loss daily energy requirement";
    recommendationReason = "Overweight body condition";
  } else if (isAdult && finalScore > 5.4 && finalScore < 6.8) {
    recommendedDer = obeseProneDer;
    recommendationLabel = "Obese-prone daily energy requirement";
    recommendationReason = "Higher-than-ideal body condition";
  }

  return {
    rer: Math.round(rer),
    recommendedDer: Math.round(recommendedDer),
    lifeStage,
    isAdult,
    proteinTarget: breed.proteinTarget
    ,
    recommendationLabel,
    recommendationReason,
    derProfiles: {
      growth: Math.round(growthDer),
      neuteredAdult: Math.round(neuteredAdultDer),
      intactAdult: Math.round(intactAdultDer),
      weightLoss: Math.round(weightLossDer),
      obeseProne: Math.round(obeseProneDer)
    }
  };
}

export function buildDietPlan({ breedId, dogName, weightKg, ageMonths, finalScore, answers }) {
  const energy = calculateEnergy({ breedId, ageMonths, weightKg, finalScore });
  const breed = getBreedProfile(breedId);

  const goal =
    finalScore >= 6.2
      ? "slow fat loss while preserving lean muscle"
      : finalScore <= 4
        ? "gradual weight gain with muscle support"
        : "weight maintenance and consistency";

  const mealSplit =
    ageMonths < 12 ? "3 smaller meals per day" : "2 measured meals per day";

  const emphasis =
    answers.reluctantMobility === "yes"
      ? "Joint-friendly feeding and low-impact movement should be prioritized."
      : "Daily walking and structured play should stay consistent.";

  return {
    goal,
    calories: energy.recommendedDer,
    meals: mealSplit,
    proteinTarget: energy.proteinTarget,
    hydration: "Keep fresh water available at all times and use wet food strategically for satiety when needed.",
    guidance: [
      `${dogName}'s current priority is ${goal}.`,
      `Target around ${energy.recommendedDer} kcal/day, split into ${mealSplit}.`,
      `Use a diet with roughly ${energy.proteinTarget} protein, moderate fiber, and controlled treat intake.`,
      `Weigh food in grams instead of estimating by cup size.`,
      emphasis,
      `Breed note: ${breed.notes}`
    ],
    energy
  };
}

export function buildHomeDietPlans({ calories }) {
  const chickenPlan = [
    { item: "Cooked skinless chicken breast", amount: "220 g", kcal: 360 },
    { item: "Cooked white rice", amount: "240 g", kcal: 310 },
    { item: "Boiled pumpkin", amount: "160 g", kcal: 40 },
    { item: "Boiled carrots", amount: "100 g", kcal: 35 },
    { item: "Fish oil", amount: "1 tsp", kcal: 40 },
    { item: "Plain low-fat curd/yogurt", amount: "120 g", kcal: 70 }
  ];

  const turkeyPlan = [
    { item: "Cooked lean turkey mince", amount: "230 g", kcal: 395 },
    { item: "Boiled sweet potato", amount: "260 g", kcal: 225 },
    { item: "Cooked oats", amount: "140 g", kcal: 95 },
    { item: "Green beans", amount: "140 g", kcal: 45 },
    { item: "Egg", amount: "1 whole", kcal: 70 },
    { item: "Coconut or sunflower oil", amount: "1 tsp", kcal: 40 }
  ];

  function adjustPlan(basePlan) {
    const total = basePlan.reduce((sum, entry) => sum + entry.kcal, 0);
    const scale = calories / total;
    return {
      totalCalories: Math.round(total * scale),
      entries: basePlan.map((entry) => ({
        ...entry,
        scaledAmount: scaleAmount(entry.amount, scale),
        scaledKcal: Math.round(entry.kcal * scale)
      }))
    };
  }

  return [
    {
      title: "Home diet plan 1",
      emphasis: "Chicken, rice and pumpkin maintenance bowl",
      ...adjustPlan(chickenPlan)
    },
    {
      title: "Home diet plan 2",
      emphasis: "Turkey, sweet potato and oats maintenance bowl",
      ...adjustPlan(turkeyPlan)
    }
  ];
}

function scaleAmount(amount, scale) {
  const match = amount.match(/^([\d.]+)\s*(.*)$/);
  if (!match) return amount;
  const value = Number(match[1]);
  const unit = match[2];
  if (Number.isNaN(value)) return amount;
  const scaled = value * scale;
  const rounded = unit.toLowerCase().includes("tsp")
    ? scaled.toFixed(1)
    : scaled < 10
      ? scaled.toFixed(1)
      : Math.round(scaled);
  return `${rounded} ${unit}`.trim();
}

export function makeWeightChartData(breedId, ageMonths, weightKg) {
  return {
    series: getBreedGrowthSeries(breedId),
    actual: {
      month: ageMonths,
      kg: weightKg
    }
  };
}
