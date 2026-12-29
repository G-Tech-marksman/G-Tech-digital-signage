export type ScreenOrientation = "horizontal" | "vertical";

export function normalizeOrientation(value: unknown, fallback: ScreenOrientation = "horizontal"): ScreenOrientation {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();
  if (raw === "vertical" || raw === "portrait") return "vertical";
  if (raw === "horizontal" || raw === "landscape") return "horizontal";
  return fallback;
}
