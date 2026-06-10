import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TrainerMaster",
    short_name: "TrainerMaster",
    description:
      "Il tuo preparatore atletico e nutrizionista personale: corpo, allenamenti, alimentazione e coach AI.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    background_color: "#060709",
    theme_color: "#060709",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
