import type { MetadataRoute } from "next";
import { withBasePath } from "@/lib/base-path";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RUUP?",
    short_name: "RUUP?",
    description: "Your night isn’t over. Meet tonight.",
    start_url: withBasePath("/") || "/",
    scope: withBasePath("/") || "/",
    display: "standalone",
    background_color: "#101110",
    theme_color: "#101110",
    icons: [
      {
        src: withBasePath("/icons/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: withBasePath("/icons/icon-512.png"),
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: withBasePath("/apple-touch-icon.png"),
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
