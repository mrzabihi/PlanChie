import type { MetadataRoute } from "next";
import { BRAND_NAME_EN } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Brand name is exactly the 9-character string `PlanChie?` (Latin `?`),
    // imported from the single source of truth (`@/lib/brand`).
    // `dir: "auto"` lets the name render LTR (first strong char is `P`) while
    // the Persian description still renders RTL — an RTL manifest direction
    // would push the trailing `?` to the start of the brand.
    name: BRAND_NAME_EN,
    short_name: BRAND_NAME_EN,
    description: "از یه کاری کنیم، یه پلن واقعی",
    // The installable PWA is the app surface, so it launches into the app home.
    start_url: "/home",
    scope: "/",
    display: "standalone",
    dir: "auto",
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
