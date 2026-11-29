import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "پلن چیه؟",
    short_name: "پلن چیه",
    description: "از یه کاری کنیم، یه پلن واقعی.",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "fa-IR",
    background_color: "#f6f0e6",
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
