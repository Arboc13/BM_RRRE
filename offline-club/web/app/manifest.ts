import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OutThere",
    short_name: "OutThere",
    description: "Rețeaua socială care vrea să o închizi.",
    lang: "ro",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1e3d30",
    icons: [
      // The OutThere hamster, the same image as the Android app's launcher icon (OC48).
      { src: "/brand/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
    ],
  };
}
