export function buildOverlayGradient(
  startColor,
  endColor,
  angle = "135deg",
) {
  const resolvedStartColor = String(startColor || "#000000").trim() || "#000000";
  const resolvedEndColor = String(endColor || "#111111").trim() || "#111111";

  return `linear-gradient(${angle}, color-mix(in srgb, ${resolvedStartColor} 66%, transparent), color-mix(in srgb, ${resolvedEndColor} 58%, transparent))`;
}
