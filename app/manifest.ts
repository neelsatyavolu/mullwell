import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mullwell",
    short_name: "Mullwell",
    description: "Learn a topic, cram for a test or review your notes, and see what you really know.",
    start_url: "/",
    display: "standalone",
    background_color: "#E3F3F5",
    theme_color: "#0A6C80",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
