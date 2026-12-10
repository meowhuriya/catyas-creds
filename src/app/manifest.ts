import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Valeria's Creds",
    short_name: "Valeria's Creds",
    description: "Exams, assignments, focus and grades in one place. © 2026 Sayeeda Huriya Fatima.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F4EF",
    theme_color: "#C8102E",
    categories: ["education", "productivity"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Focus", url: "/focus", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Exams", url: "/prep", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Class board", url: "/class", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
