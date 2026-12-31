import type { MetadataRoute } from "next";
import { playStore } from "@/lib/env";

export default function manifest(): MetadataRoute.Manifest {
  const store = playStore();
  return {
    name: "Dose Care",
    short_name: "Dose Care",
    description: "Medicine reminders for families, kept on schedule.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3F6F8",
    theme_color: "#F3F6F8",
    // Android already has the Play Store app. Ask Chrome to prefer that listing
    // over installing this website.
    prefer_related_applications: !store.isPlaceholder,
    related_applications: store.isPlaceholder
      ? undefined
      : [
          {
            platform: "play",
            url: store.url,
            id: "com.thinktank.dosecare",
          },
        ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
