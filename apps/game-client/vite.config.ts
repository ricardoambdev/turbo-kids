import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  server: {
    port: 5173,
    host: "0.0.0.0",
  },
  build: {
    target: "es2020",
    rollupOptions: {
      input: {
        main: resolvePath("./index.html"),
        screen: resolvePath("./screen.html"),
        admin: resolvePath("./admin.html"),
      },
    },
  },
});
