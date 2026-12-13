import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PlanChie? پلن‌چیه؟",
    short_name: "PlanChie?",
    description: "از یه کاری کنیم، یه پلن واقعی",
    // The installable PWA is the app surface, so it launches into the app home.
    start_url: "/home",
    scope: "/",
    display: "standalone",
    dir: "rtl",
    lang: "fa-IR",
    background_color: "#faf5eb",
    theme_color: "#c6a154",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
