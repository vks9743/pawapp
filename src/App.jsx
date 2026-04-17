import { useEffect, useMemo, useState } from "react";
import { breedProfiles, getBreedProfile } from "./data/breedProfiles";
import { analyzeDogImage } from "./lib/imageAnalysis";
import {
  buildHomeDietPlans,
  buildDietPlan,
  combineScores,
  makeWeightChartData,
  scoreMetadataLayer,
  scoreOwnerLayer
} from "./lib/scoring";
import { getSavedReports, saveReport } from "./lib/storage";

const initialForm = {
  dogName: "Milo",
  breedId: "labrador-retriever",
  ageMonths: 30,
  weightKg: 33,
  topViewFile: null,
  sideViewFile: null,
  frontViewFile: null,
  perceivedCondition: "normal",
  reluctantMobility: "no",
  recentlyLean: "no",
  whatsappNumber: ""
};

const steps = [
  { id: 1, title: "Profile", caption: "Breed, age and weight" },
  { id: 2, title: "Image", caption: "Upload a dog photo" },
  { id: 3, title: "Questions", caption: "Owner observations" },
  { id: 4, title: "Report", caption: "BCS, graph and diet plan" }
];

function App() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);
  const [analysis, setAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [savedReports, setSavedReports] = useState([]);

  useEffect(() => {
    setSavedReports(getSavedReports());
  }, []);

  const breed = useMemo(() => getBreedProfile(form.breedId), [form.breedId]);
  const metadataLayer = useMemo(
    () =>
      scoreMetadataLayer({
        breedId: form.breedId,
        ageMonths: Number(form.ageMonths),
        weightKg: Number(form.weightKg)
      }),
    [form.ageMonths, form.breedId, form.weightKg]
  );

  const ownerLayer = useMemo(
    () =>
      scoreOwnerLayer({
        perceivedCondition: form.perceivedCondition,
        reluctantMobility: form.reluctantMobility,
        recentlyLean: form.recentlyLean
      }),
    [form.perceivedCondition, form.reluctantMobility, form.recentlyLean]
  );

  const finalReport = useMemo(() => {
    if (!analysis) return null;

    const finalScore = combineScores({
      metadataScore: metadataLayer.score,
      imageScore: analysis.score,
      ownerScore: ownerLayer.score
    });

    return {
      dogName: form.dogName,
      breedName: breed.name,
      ageMonths: Number(form.ageMonths),
      weightKg: Number(form.weightKg),
      metadataLayer,
      ownerLayer,
      imageLayer: analysis,
      finalScore,
      chart: makeWeightChartData(form.breedId, Number(form.ageMonths), Number(form.weightKg)),
      dietPlan: buildDietPlan({
        breedId: form.breedId,
        dogName: form.dogName,
        weightKg: Number(form.weightKg),
        ageMonths: Number(form.ageMonths),
        finalScore: finalScore.value,
        answers: form
      }),
      homeDietPlans: buildHomeDietPlans({
        calories: buildDietPlan({
          breedId: form.breedId,
          dogName: form.dogName,
          weightKg: Number(form.weightKg),
          ageMonths: Number(form.ageMonths),
          finalScore: finalScore.value,
          answers: form
        }).calories
      }),
      createdAt: new Date().toISOString()
    };
  }, [analysis, breed.name, form, metadataLayer, ownerLayer]);

  useEffect(() => {
    if (finalReport && step === 4) {
      saveReport(finalReport);
      setSavedReports(getSavedReports());
    }
  }, [finalReport, step]);

  const canContinue =
    (step === 1 && form.dogName && form.weightKg > 0 && form.ageMonths > 0) ||
    step === 2 ||
    step === 3;

  async function runAnalysis() {
    setIsAnalyzing(true);
    try {
      const imageLayer = await analyzeDogImage(
        {
          top: form.topViewFile,
          side: form.sideViewFile,
          front: form.frontViewFile
        },
        metadataLayer.score
      );
      setAnalysis(imageLayer);
      setStep(4);
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-left" />
      <div className="ambient ambient-right" />
      <main className="phone-frame">
        <section className="hero-card">
          <p className="eyebrow">AI-assisted canine nutrition and weight insight</p>
          <h1>PawScore AI</h1>
          <p className="hero-copy">
            A modern mobile workflow that blends breed standards, image analysis, and
            owner observations into one body condition score report.
          </p>
          <div className="badge-row">
            <span className="badge">Sample breed dataset</span>
            <span className="badge">3-layer BCS engine</span>
            <span className="badge">Diet plan ready</span>
          </div>
        </section>

        <StepIndicator currentStep={step} />

        <section className="screen-card">
          {step === 1 && <ProfileStep form={form} setForm={setForm} breed={breed} metadataLayer={metadataLayer} />}
          {step === 2 && <ImageStep form={form} setForm={setForm} />}
          {step === 3 && <QuestionStep form={form} setForm={setForm} ownerLayer={ownerLayer} />}
          {step === 4 && finalReport && <ReportStep report={finalReport} />}
        </section>

        <footer className="action-bar">
          <button
            className="ghost-button"
            type="button"
            disabled={step === 1}
            onClick={() => setStep((current) => Math.max(1, current - 1))}
          >
            Back
          </button>

          {step < 3 && (
            <button
              className="primary-button"
              type="button"
              disabled={!canContinue}
              onClick={() => setStep((current) => current + 1)}
            >
              Continue
            </button>
          )}

          {step === 3 && (
            <button className="primary-button" type="button" onClick={runAnalysis} disabled={isAnalyzing}>
              {isAnalyzing ? "Analyzing..." : "Generate report"}
            </button>
          )}

          {step === 4 && (
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                setAnalysis(null);
                setForm(initialForm);
                setStep(1);
              }}
            >
              New assessment
            </button>
          )}
        </footer>

        <section className="history-card">
          <div className="section-heading">
            <div>
              <p className="section-label">Local report cache</p>
              <h2>Recent assessments</h2>
            </div>
            <span className="pill">{savedReports.length} saved</span>
          </div>
          <div className="history-list">
            {savedReports.length === 0 && <p className="muted">No saved reports yet.</p>}
            {savedReports.map((report) => (
              <article className="history-item" key={`${report.createdAt}-${report.dogName}`}>
                <div>
                  <strong>{report.dogName}</strong>
                  <p>
                    {report.breedName} | BCS {report.finalScore.value}
                  </p>
                </div>
                <span>{report.finalScore.label}</span>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function StepIndicator({ currentStep }) {
  return (
    <section className="step-strip">
      {steps.map((entry) => (
        <article
          key={entry.id}
          className={`step-pill ${entry.id === currentStep ? "active" : ""} ${entry.id < currentStep ? "done" : ""}`}
        >
          <span>{entry.id}</span>
          <div>
            <strong>{entry.title}</strong>
            <small>{entry.caption}</small>
          </div>
        </article>
      ))}
    </section>
  );
}

function ProfileStep({ form, setForm, breed, metadataLayer }) {
  return (
    <div className="content-stack">
      <div className="section-heading">
        <div>
          <p className="section-label">Layer 1</p>
          <h2>Breed + age + weight</h2>
        </div>
        <span className="pill">Basic info only</span>
      </div>

      <div className="field-grid">
        <label>
          Dog name
          <input
            value={form.dogName}
            onChange={(event) => setForm({ ...form, dogName: event.target.value })}
          />
        </label>
        <label>
          Breed
          <select
            value={form.breedId}
            onChange={(event) => setForm({ ...form, breedId: event.target.value })}
          >
            {breedProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Age (months)
          <input
            type="number"
            min="2"
            value={form.ageMonths}
            onChange={(event) => setForm({ ...form, ageMonths: Number(event.target.value) })}
          />
        </label>
        <label>
          Current weight (kg)
          <input
            type="number"
            step="0.1"
            min="0.5"
            value={form.weightKg}
            onChange={(event) => setForm({ ...form, weightKg: Number(event.target.value) })}
          />
        </label>
      </div>
    </div>
  );
}

function ImageStep({ form, setForm }) {
  const uploadFields = [
    ["topViewFile", "Top view", "Stand above the dog and capture the full body outline."],
    ["sideViewFile", "Side view", "Capture the dog standing naturally from the side."],
    ["frontViewFile", "Front view", "Capture the dog standing from the front with full chest visible."]
  ];

  return (
    <div className="content-stack">
      <div className="section-heading">
        <div>
          <p className="section-label">Layer 2</p>
          <h2>Image analysis</h2>
        </div>
        <span className="pill">3 required views</span>
      </div>

      {uploadFields.map(([field, title, hint]) => (
        <label className="upload-zone" key={field}>
          <input
            type="file"
            accept="image/*"
            onChange={(event) =>
              setForm({ ...form, [field]: event.target.files?.[0] ?? null })
            }
          />
          <strong>{title}</strong>
          <p>{hint}</p>
          {form[field] && <span className="file-chip">{form[field].name}</span>}
        </label>
      ))}

      <article className="insight-panel">
        <p>The final BCS will be driven mainly by image analysis from these three views.</p>
        <small>
          Breed, age, and weight will slightly reduce or increase the score before the
          questionnaire makes the final adjustment.
        </small>
      </article>
    </div>
  );
}

function QuestionStep({ form, setForm, ownerLayer }) {
  return (
    <div className="content-stack">
      <div className="section-heading">
        <div>
          <p className="section-label">Layer 3</p>
          <h2>Owner questionnaire</h2>
        </div>
        <span className="pill">Behavioral context</span>
      </div>

      <QuestionCard
        title="1. Do you feel your dog is underweight, overweight or normal?"
        value={form.perceivedCondition}
        onChange={(value) => setForm({ ...form, perceivedCondition: value })}
        options={[
          ["underweight", "Underweight"],
          ["normal", "Normal"],
          ["overweight", "Overweight"]
        ]}
      />

      <QuestionCard
        title="2. Do you feel your dog is reluctant to stand up and climb staircases?"
        value={form.reluctantMobility}
        onChange={(value) => setForm({ ...form, reluctantMobility: value })}
        options={[
          ["yes", "Yes"],
          ["no", "No"]
        ]}
      />

      <QuestionCard
        title="3. Do you feel that your dog is getting lean recently?"
        value={form.recentlyLean}
        onChange={(value) => setForm({ ...form, recentlyLean: value })}
        options={[
          ["yes", "Yes"],
          ["no", "No"]
        ]}
      />

      <label>
        Your WhatsApp number
        <input
          type="tel"
          placeholder="e.g. +94 77 123 4567"
          value={form.whatsappNumber}
          onChange={(event) => setForm({ ...form, whatsappNumber: event.target.value })}
        />
      </label>

      <article className="insight-panel">
        <p>Questionnaire layer score: {ownerLayer.score}</p>
        <small>{ownerLayer.summary}</small>
      </article>
    </div>
  );
}

function ReportStep({ report }) {
  const nearestPoint =
    report.chart.series.find((point) => point.month >= report.chart.actual.month) ??
    report.chart.series.at(-1);
  const chartStatus =
    report.chart.actual.kg < nearestPoint.minKg
      ? "Below target range"
      : report.chart.actual.kg > nearestPoint.maxKg
        ? "Above target range"
        : "Inside target range";

  return (
    <div className="content-stack">
      <div className="section-heading">
        <div>
          <p className="section-label">Final report</p>
          <h2>{report.dogName}'s body condition summary</h2>
        </div>
        <span className="score-pill">BCS {report.finalScore.value}</span>
      </div>

      <article className="result-hero">
        <div>
          <p className="section-label">Interpretation</p>
          <h3>{report.finalScore.label}</h3>
          <p>{report.finalScore.interpretation}</p>
        </div>
        <div className="layer-stack">
          <span>Image-led score {report.imageLayer.score}</span>
          <span>Breed/age/weight adjust {report.metadataLayer.score}</span>
          <span>Questionnaire adjust {report.ownerLayer.score}</span>
        </div>
      </article>

      <div className="stats-grid">
        <MetricCard label="Breed" value={report.breedName} />
        <MetricCard label="Age" value={`${report.ageMonths} mo`} />
        <MetricCard label="Weight" value={`${report.weightKg} kg`} />
      </div>

      <article className="chart-card">
        <div className="section-heading">
          <div>
            <p className="section-label">Weight chart</p>
            <h3>Expected vs current weight</h3>
          </div>
        </div>
        <WeightChart chart={report.chart} />
        <div className="chart-summary">
          <div className="chart-summary-card">
            <small>Status</small>
            <strong>{chartStatus}</strong>
          </div>
          <div className="chart-summary-card">
            <small>Your dog</small>
            <strong>
              {report.chart.actual.kg} kg at {report.chart.actual.month} months
            </strong>
          </div>
          <div className="chart-summary-card">
            <small>Ideal at this age</small>
            <strong>
              {nearestPoint.minKg}-{nearestPoint.maxKg} kg
            </strong>
          </div>
        </div>
      </article>

      <article className="chart-card">
        <div className="section-heading">
          <div>
            <p className="section-label">Visual layer</p>
            <h3>Three-view image analysis</h3>
          </div>
          <span className="pill">Confidence {Math.round(report.imageLayer.confidence * 100)}%</span>
        </div>
        <p className="muted">{report.imageLayer.explanation}</p>
        <div className="preview-grid">
          {report.imageLayer.views?.map((view) =>
            view.previewUrl ? (
              <figure className="preview-card" key={view.label}>
                <img className="preview-image" src={view.previewUrl} alt={`${view.label} dog preview`} />
                <figcaption>
                  {view.label} | Score {view.score}
                </figcaption>
              </figure>
            ) : null
          )}
        </div>
      </article>

      <article className="diet-card">
        <div className="section-heading">
          <div>
            <p className="section-label">Energy report</p>
            <h3>RER, DER and home diet plans</h3>
          </div>
          <span className="pill">{report.dietPlan.calories} kcal/day</span>
        </div>
        <p className="diet-goal">Goal: {report.dietPlan.goal}</p>
        <div className="stats-grid energy-grid">
          <MetricCard label={`${report.dogName}'s RER`} value={`${report.dietPlan.energy.rer} kcal`} />
          <MetricCard
            label={report.dietPlan.energy.recommendationLabel}
            value={`${report.dietPlan.calories} kcal`}
          />
          <MetricCard label={`${report.dogName}'s life stage`} value={report.dietPlan.energy.lifeStage} />
        </div>
        <div className="energy-breakdown">
          <article className="energy-card">
            <small>Relevant energy calculation</small>
            <strong>{report.dietPlan.energy.recommendationLabel}</strong>
            <p className="muted">{report.dietPlan.energy.recommendationReason}</p>
          </article>
          <article className="energy-card">
            <small>Daily energy requirement</small>
            <strong>{report.dietPlan.calories} kcal/day</strong>
            <p className="muted">This is the most relevant daily target for this dog's current condition.</p>
          </article>
        </div>
        <ul className="guidance-list">
          {report.dietPlan.guidance.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="diet-plan-list">
          {report.homeDietPlans.map((plan) => (
            <article className="diet-option-card" key={plan.title}>
              <p className="section-label">{plan.title}</p>
              <h4>{plan.emphasis}</h4>
              <p className="muted">Approx. {plan.totalCalories} kcal/day</p>
              <ul className="guidance-list">
                {plan.entries.map((entry) => (
                  <li key={`${plan.title}-${entry.item}`}>
                    {entry.item}: {entry.scaledAmount} ({entry.scaledKcal} kcal)
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <article className="vet-cta-card">
          <div className="section-heading">
            <div>
              <p className="section-label">Next step</p>
              <h3>Consult a vet for customized diet plan</h3>
            </div>
          </div>
          <label>
            Your WhatsApp number
            <input
              type="tel"
              placeholder="e.g. +94 77 123 4567"
              value={report.whatsappNumber ?? ""}
              readOnly
            />
          </label>
          <a
            className="primary-button consult-button"
            href={`https://wa.me/${String(report.whatsappNumber ?? "")
              .replace(/[^\d]/g, "")}`}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!report.whatsappNumber}
            onClick={(event) => {
              if (!report.whatsappNumber) {
                event.preventDefault();
              }
            }}
          >
            Consult now
          </a>
        </article>
      </article>
    </div>
  );
}

function QuestionCard({ title, value, onChange, options }) {
  return (
    <article className="question-card">
      <p>{title}</p>
      <div className="choice-row">
        {options.map(([optionValue, label]) => (
          <button
            key={optionValue}
            type="button"
            className={`choice-chip ${value === optionValue ? "selected" : ""}`}
            onClick={() => onChange(optionValue)}
          >
            {label}
          </button>
        ))}
      </div>
    </article>
  );
}

function MetricCard({ label, value }) {
  return (
    <article className="metric-card">
      <small>{label}</small>
      <strong>{value}</strong>
    </article>
  );
}

function WeightChart({ chart }) {
  const width = 340;
  const height = 250;
  const padding = 34;
  const maxMonth = Math.max(...chart.series.map((point) => point.month), chart.actual.month);
  const maxWeight = Math.max(...chart.series.map((point) => point.maxKg), chart.actual.kg) + 2;
  const actualMonth = chart.actual.month;
  const actualKg = chart.actual.kg;
  const nearestPoint =
    chart.series.find((point) => point.month >= actualMonth) ?? chart.series.at(-1);
  const status =
    actualKg < nearestPoint.minKg
      ? "Below target range"
      : actualKg > nearestPoint.maxKg
        ? "Above target range"
        : "Inside target range";

  function xFor(month) {
    return padding + (month / maxMonth) * (width - padding * 2);
  }

  function yFor(kg) {
    return height - padding - (kg / maxWeight) * (height - padding * 2);
  }

  const linePath = chart.series
    .map((point, index) => `${index === 0 ? "M" : "L"} ${xFor(point.month)} ${yFor(point.midKg)}`)
    .join(" ");
  const upperBoundPath = chart.series
    .map((point, index) => `${index === 0 ? "M" : "L"} ${xFor(point.month)} ${yFor(point.maxKg)}`)
    .join(" ");
  const lowerBoundPath = chart.series
    .map((point, index) => `${index === 0 ? "M" : "L"} ${xFor(point.month)} ${yFor(point.minKg)}`)
    .join(" ");
  const areaPath = [
    upperBoundPath,
    ...[...chart.series]
      .reverse()
      .map((point, index) => `${index === 0 ? "L" : "L"} ${xFor(point.month)} ${yFor(point.minKg)}`),
    "Z"
  ].join(" ");
  const pointX = xFor(actualMonth);
  const pointY = yFor(actualKg);
  const labelAnchor = pointX > width - 120 ? "end" : "start";
  const labelX = labelAnchor === "end" ? pointX - 10 : pointX + 10;
  const xTicks = [0, 6, 12, 18, 24].filter((tick) => tick <= maxMonth);
  if (!xTicks.includes(maxMonth)) xTicks.push(maxMonth);
  const yTicks = Array.from({ length: 5 }, (_, index) =>
    Math.round((maxWeight / 4) * index)
  );

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="weight-chart" role="img" aria-label="Dog weight comparison chart">
      {yTicks.map((tick) => {
        const y = yFor(tick);
        return (
          <g key={`y-${tick}`}>
            <line x1={padding} x2={width - padding} y1={y} y2={y} className="grid-line" />
            <text x={8} y={y + 4} className="axis-label">
              {tick}kg
            </text>
          </g>
        );
      })}

      {xTicks.map((tick) => {
        const x = xFor(tick);
        return (
          <g key={`x-${tick}`}>
            <line x1={x} x2={x} y1={padding} y2={height - padding} className="grid-line vertical" />
            <text x={x - 10} y={height - 10} className="axis-label">
              {tick}m
            </text>
          </g>
        );
      })}

      <path d={areaPath} className="target-area" />
      {chart.series.map((point) => {
        const x = xFor(point.month);
        const minY = yFor(point.minKg);
        const maxY = yFor(point.maxKg);
        return (
          <line
            key={point.month}
            x1={x}
            x2={x}
            y1={maxY}
            y2={minY}
            className="range-line"
          />
        );
      })}

      <path d={upperBoundPath} className="bound-line" />
      <path d={lowerBoundPath} className="bound-line soft" />
      <path d={linePath} className="mid-line" />
      <line
        x1={padding}
        x2={pointX}
        y1={pointY}
        y2={pointY}
        className="actual-line"
      />
      <line
        x1={pointX}
        x2={pointX}
        y1={height - padding}
        y2={pointY}
        className="actual-line vertical"
      />
      <circle cx={pointX} cy={pointY} r="7" className="actual-point" />
      <text
        x={labelX}
        y={pointY - 12}
        textAnchor={labelAnchor}
        className="status-label"
      >
        Your dog
      </text>

      <text x={padding} y={18} className="legend-label">
        Ideal breed range by age
      </text>
      <text x={width / 2 - 28} y={height - 10} className="axis-label">
        Age in months
      </text>
      <text x={12} y={padding - 14} className="axis-label">
        Weight
      </text>
    </svg>
  );
}

export default App;
