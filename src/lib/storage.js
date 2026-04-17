const STORAGE_KEY = "pawscore-ai-reports";

export function saveReport(report) {
  const existing = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
  const next = [report, ...existing].slice(0, 12);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function getSavedReports() {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
}
