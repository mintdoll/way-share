import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "spa-map-route",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const url = req.url;
          const pathname = url?.split("?")[0];

          if (pathname === "/map" || pathname === "/map/") {
            req.url = url?.replace(pathname, "/index.html");
          }

          next();
        });
      },
    },
  ],
});