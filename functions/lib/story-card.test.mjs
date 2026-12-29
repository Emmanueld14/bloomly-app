import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decodePng } from "./png-codec.js";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  PORTRAIT_HEIGHT,
  PORTRAIT_WIDTH,
  coverIsLettering,
  renderPortraitCardPng,
  renderStoryCardPng,
} from "./story-card.js";

const atlas = new Uint8Array(readFileSync(new URL("../../public/og/story-card-atlas.png", import.meta.url)));

function solid(width, height, rgba) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgba[0];
    data[i + 1] = rgba[1];
    data[i + 2] = rgba[2];
    data[i + 3] = rgba[3];
  }
  return { width, height, data };
}

function pngSize(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const story = {
  title: "The Untold Truth About Healing",
  excerpt: "The hardest part about healing and trying to love again is letting yourself love yourself.",
  author: "Jemimah Mwangi",
  category: "Reflections",
  date: "21 Dec 2026",
  readTime: 1,
  imageCredit: "Artistic caption · Between Carpools, Pinterest",
  path: "bloomly.co.ke/story/the-untold-truth-about-healing",
};

test("lettering covers are detected from a light paper field", () => {
  assert.equal(coverIsLettering(solid(80, 40, [255, 255, 255, 255])), true);
  assert.equal(coverIsLettering(solid(80, 40, [18, 16, 16, 255])), false);
});

test("landscape magazine card is 1200×630 with or without a cover", async () => {
  const withCover = await renderStoryCardPng({ ...story, coverImage: solid(734, 434, [255, 255, 255, 255]) }, atlas);
  const fallback = await renderStoryCardPng({ ...story, coverImage: null, imageCredit: "" }, atlas);
  assert.deepEqual(pngSize(withCover), { width: CARD_WIDTH, height: CARD_HEIGHT });
  assert.deepEqual(pngSize(fallback), { width: CARD_WIDTH, height: CARD_HEIGHT });
  const decoded = await decodePng(fallback);
  assert.equal(decoded.width, 1200);
  assert.equal(decoded.height, 630);
});

test("portrait quote card stays a download extra at 1080×1350", async () => {
  const png = await renderPortraitCardPng({ ...story, coverImage: solid(734, 434, [248, 246, 240, 255]) }, atlas);
  assert.deepEqual(pngSize(png), { width: PORTRAIT_WIDTH, height: PORTRAIT_HEIGHT });
});
