import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BLEED_ASPECT,
  CARD_CORNER_RADIUS_MM,
  CARD_WIDTH_MM,
  CORNER_RADIUS_X_PCT,
  CORNER_RADIUS_Y_PCT,
  MPC_BLEED_HEIGHT,
  MPC_BLEED_PX,
  MPC_BLEED_WIDTH,
  MPC_TRIM_HEIGHT,
  MPC_TRIM_WIDTH,
  SAFE_INSET_X_PCT,
  SAFE_INSET_Y_PCT,
  TRIM_ASPECT,
  TRIM_INSET_X_PCT,
  TRIM_INSET_Y_PCT,
  TRIM_SCALE_X_PCT,
  TRIM_SCALE_Y_PCT,
  classifyImageAspect,
  localAspectNotice,
} from "../src/lib/cardFrame.ts";

test("MPC bleed trim geometry preserves exact 1:1 aspect ratio and circular corners", () => {
  assert.equal(MPC_TRIM_WIDTH, MPC_BLEED_WIDTH - 2 * MPC_BLEED_PX);
  assert.equal(MPC_TRIM_HEIGHT, MPC_BLEED_HEIGHT - 2 * MPC_BLEED_PX);

  // Scaling a 744x1038 viewport by TRIM_SCALE restores exact 816x1110 proportions.
  const renderedWidth = MPC_TRIM_WIDTH * (TRIM_SCALE_X_PCT / 100);
  const renderedHeight = MPC_TRIM_HEIGHT * (TRIM_SCALE_Y_PCT / 100);
  assert.ok(Math.abs(renderedWidth - MPC_BLEED_WIDTH) < 1e-9);
  assert.ok(Math.abs(renderedHeight - MPC_BLEED_HEIGHT) < 1e-9);
  assert.ok(Math.abs(renderedWidth / renderedHeight - BLEED_ASPECT) < 1e-9);

  // Trim insets and scales are exact mathematical inverses so toggling Full bleed
  // keeps the inner card artwork anchored without shifting.
  assert.ok(
    Math.abs((1 - (2 * TRIM_INSET_X_PCT) / 100) * (TRIM_SCALE_X_PCT / 100) - 1) <
      1e-9,
  );
  assert.ok(
    Math.abs((1 - (2 * TRIM_INSET_Y_PCT) / 100) * (TRIM_SCALE_Y_PCT / 100) - 1) <
      1e-9,
  );
  assert.ok(SAFE_INSET_X_PCT > TRIM_INSET_X_PCT);
  assert.ok(SAFE_INSET_Y_PCT > TRIM_INSET_Y_PCT);

  // Corner radii produce an exact circular arc on a 744x1038 card box.
  const radiusX = MPC_TRIM_WIDTH * (CORNER_RADIUS_X_PCT / 100);
  const radiusY = MPC_TRIM_HEIGHT * (CORNER_RADIUS_Y_PCT / 100);
  assert.ok(Math.abs(radiusX - radiusY) < 1e-9);
  assert.ok(
    Math.abs(CORNER_RADIUS_X_PCT - (CARD_CORNER_RADIUS_MM / CARD_WIDTH_MM) * 100) <
      1e-9,
  );
  assert.ok(Math.abs(TRIM_ASPECT - 744 / 1038) < 1e-9);
});

test("classifyImageAspect distinguishes MPC bleed, trimmed cards, and nonstandard images", () => {
  assert.equal(classifyImageAspect(816, 1110), "bleed");
  assert.equal(classifyImageAspect(640, 871), "bleed");
  assert.equal(classifyImageAspect(1632, 2220), "bleed");
  assert.equal(classifyImageAspect(822, 1122), "bleed");

  assert.equal(classifyImageAspect(745, 1040), "trimmed");
  assert.equal(classifyImageAspect(630, 880), "trimmed");
  assert.equal(classifyImageAspect(200, 280), "trimmed");

  assert.equal(classifyImageAspect(1000, 1000), "nonstandard");
  assert.equal(classifyImageAspect(1200, 800), "nonstandard");

  assert.equal(classifyImageAspect(0, 1110), null);
  assert.equal(classifyImageAspect(816, -5), null);
  assert.equal(classifyImageAspect(Number.NaN, 1110), null);
});

test("localAspectNotice only flags local images that do not match MPC bleed proportions", () => {
  assert.equal(localAspectNotice("GoogleDrive", "trimmed"), "");
  assert.equal(localAspectNotice("GoogleDrive", "nonstandard"), "");
  assert.equal(localAspectNotice(undefined, "trimmed"), "");
  assert.equal(localAspectNotice("LocalFile", "bleed"), "");
  assert.equal(localAspectNotice("LocalFile", null), "");
  assert.match(localAspectNotice("LocalFile", "trimmed"), /without MPC bleed/i);
  assert.match(localAspectNotice("LocalFile", "nonstandard"), /63×88 mm/i);
});
