import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

// Lets phones add MyChores to the home screen with its logo and open it full-screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyChores",
    short_name: "MyChores",
    description: "Today's chores, and Wi-Fi that switches on when they're done.",
    id: `${base}/`,
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    background_color: "#f7f4ef",
    theme_color: "#4f6bed",
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
