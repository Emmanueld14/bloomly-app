import { pagesAssetLoader, storyCardResponse } from "../../lib/story-card.js";

export async function onRequest(context) {
  return storyCardResponse(context.request, "story", await pagesAssetLoader(context));
}
