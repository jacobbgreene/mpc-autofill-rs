/**
 * Physical MakePlayingCards 63×88 mm card framing geometry (300 DPI reference,
 * matching crates/core/src/image_proc.rs's 1110 px full-bleed height).
 *
 * All transforms are display-only; downloaded and uploaded print files remain
 * untouched with their full 1/8" print bleed intact.
 */
export const MPC_BLEED_WIDTH = 816;
export const MPC_BLEED_HEIGHT = 1110;
export const MPC_BLEED_PX = 36;
export const MPC_TRIM_WIDTH = MPC_BLEED_WIDTH - MPC_BLEED_PX * 2; // 744
export const MPC_TRIM_HEIGHT = MPC_BLEED_HEIGHT - MPC_BLEED_PX * 2; // 1038
export const MPC_SAFE_INSET_PX = 36;

export const CARD_WIDTH_MM = 63;
export const CARD_HEIGHT_MM = 88;
export const CARD_CORNER_RADIUS_MM = 3;

export const BLEED_ASPECT = MPC_BLEED_WIDTH / MPC_BLEED_HEIGHT;
export const TRIM_ASPECT = MPC_TRIM_WIDTH / MPC_TRIM_HEIGHT;

/** Bleed margin as a percentage of the full-bleed canvas on each side. */
export const TRIM_INSET_X_PCT = (MPC_BLEED_PX / MPC_BLEED_WIDTH) * 100;
export const TRIM_INSET_Y_PCT = (MPC_BLEED_PX / MPC_BLEED_HEIGHT) * 100;

/** Safe-zone inset from the outer full-bleed edge on each side. */
export const SAFE_INSET_X_PCT =
  ((MPC_BLEED_PX + MPC_SAFE_INSET_PX) / MPC_BLEED_WIDTH) * 100;
export const SAFE_INSET_Y_PCT =
  ((MPC_BLEED_PX + MPC_SAFE_INSET_PX) / MPC_BLEED_HEIGHT) * 100;

/** Scale needed to frame an 816×1110 full-bleed image inside a 744×1038 viewport. */
export const TRIM_SCALE_X_PCT = (MPC_BLEED_WIDTH / MPC_TRIM_WIDTH) * 100;
export const TRIM_SCALE_Y_PCT = (MPC_BLEED_HEIGHT / MPC_TRIM_HEIGHT) * 100;

/** Proportional circular 3 mm corner radius for a 744×1038 card viewport. */
export const CORNER_RADIUS_X_PCT =
  (CARD_CORNER_RADIUS_MM / CARD_WIDTH_MM) * 100;
export const CORNER_RADIUS_Y_PCT = CORNER_RADIUS_X_PCT * TRIM_ASPECT;

export type ImageAspectKind = "bleed" | "trimmed" | "nonstandard";

/**
 * Classify a loaded image's natural dimensions relative to MPC's 63×88 mm spec.
 * - "bleed": matches MPC 63×88 mm (816×1110, 640×871) or Poker (822×1122) full bleed
 * - "trimmed": matches a card without bleed (e.g. Scryfall 745×1040, 63×88, 5:7)
 * - "nonstandard": any other aspect ratio
 */
export function classifyImageAspect(
  width: number,
  height: number,
): ImageAspectKind | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  const ratio = width / height;
  if (ratio >= 0.724 && ratio <= 0.748) return "bleed";
  if (ratio >= 0.705 && ratio < 0.724) return "trimmed";
  return "nonstandard";
}

export function localAspectNotice(
  source: "GoogleDrive" | "LocalFile" | undefined,
  aspect: ImageAspectKind | null,
): string {
  if (source !== "LocalFile" || !aspect || aspect === "bleed") return "";
  if (aspect === "trimmed") {
    return "This local image looks already trimmed without MPC bleed. MakePlayingCards will crop its outer edges—switch to Full bleed to verify.";
  }
  return "This local image’s proportions differ from MPC’s 63×88 mm bleed template. Switch to Full bleed to check how its edges will be cropped.";
}
