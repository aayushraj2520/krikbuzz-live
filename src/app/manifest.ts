import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Krikbuzz Live — Real-Time Cricket Match Centre",
    short_name: "Krikbuzz",
    description:
      "Live ball-by-ball cricket scores, AI commentary, over predictions, and offline scorecard.",
    start_url: "/",
    display: "standalone",
    background_color: "#0F0F0F",
    theme_color: "#009270",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}