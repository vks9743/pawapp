function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

async function analyzeSingleDogImage(file, metadataScore, label) {
  if (!file) {
    return {
      previewUrl: "",
      score: metadataScore,
      confidence: 0.2,
      label,
      explanation: "No image uploaded, so this view falls back to the metadata score."
    };
  }

  const previewUrl = URL.createObjectURL(file);
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const targetWidth = 220;
  const scale = targetWidth / bitmap.width;
  canvas.width = targetWidth;
  canvas.height = Math.max(120, Math.round(bitmap.height * scale));
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let brightnessTotal = 0;
  let contrastAccumulator = 0;
  let nonBackgroundPixels = 0;

  for (let index = 0; index < data.length; index += 4) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const luminance = (r + g + b) / 3;
    brightnessTotal += luminance;
    contrastAccumulator += Math.abs(r - g) + Math.abs(g - b) + Math.abs(b - r);
    if (luminance < 245) nonBackgroundPixels += 1;
  }

  const pixels = data.length / 4;
  const avgBrightness = brightnessTotal / pixels;
  const normalizedContrast = contrastAccumulator / (pixels * 255 * 1.5);
  const fillRatio = nonBackgroundPixels / pixels;
  const aspectRatio = canvas.width / canvas.height;

  const silhouetteSignal = clamp((fillRatio - 0.32) * 8, -1.2, 1.2);
  const densitySignal = clamp((0.45 - normalizedContrast) * 4, -0.9, 0.9);
  const framingSignal = clamp((aspectRatio - 0.8) * -1.3, -0.6, 0.6);
  const lightingSignal = clamp((avgBrightness - 138) / 80, -0.35, 0.35);

  const visualShift = silhouetteSignal + densitySignal + framingSignal + lightingSignal;
  const score = Number(clamp(metadataScore + visualShift, 1, 9).toFixed(1));
  const confidence = Number(clamp(0.55 + fillRatio * 0.35 + normalizedContrast * 0.15, 0.4, 0.92).toFixed(2));

  return {
    previewUrl,
    score,
    confidence,
    label,
    explanation:
      "Visual estimate uses a sample heuristic model based on silhouette fill, framing, and contrast. Replace this with a trained CNN or vision API for production diagnosis.",
    stats: {
      avgBrightness: Math.round(avgBrightness),
      fillRatio: Number(fillRatio.toFixed(2)),
      normalizedContrast: Number(normalizedContrast.toFixed(2))
    }
  };
}

export async function analyzeDogImage(files, metadataScore) {
  const orderedViews = [
    ["top", "Top view"],
    ["side", "Side view"],
    ["front", "Front view"]
  ];

  const views = await Promise.all(
    orderedViews.map(([key, label]) =>
      analyzeSingleDogImage(files?.[key] ?? null, metadataScore, label)
    )
  );

  const weightedScore =
    views[0].score * 0.35 +
    views[1].score * 0.45 +
    views[2].score * 0.2;

  const averageConfidence =
    views.reduce((total, view) => total + view.confidence, 0) / views.length;

  return {
    previewUrl: views.find((view) => view.previewUrl)?.previewUrl ?? "",
    score: Number(clamp(weightedScore, 1, 9).toFixed(1)),
    confidence: Number(clamp(averageConfidence, 0.2, 0.95).toFixed(2)),
    explanation:
      "Visual scoring now aggregates top, side, and front dog photos, with the side view weighted highest because body outline is most visible there.",
    views
  };
}
