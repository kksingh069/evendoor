export default function manifest() {
  return {
    name: "Evendoor move-in report",
    short_name: "Evendoor",
    description: "Dated photos of your rented home, room by room, on the day you move in.",
    id: "/app",
    start_url: "/app",
    display: "standalone",
    background_color: "#0d0907",
    theme_color: "#0d0907",
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
