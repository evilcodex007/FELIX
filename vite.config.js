import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
// Tauri expects a fixed port and will fail if it's occupied.
var host = process.env.TAURI_DEV_HOST;
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": resolve(__dirname, "src"),
        },
    },
    // Tauri specific configuration (see https://v2.tauri.app/start/frontend/vite/)
    clearScreen: false,
    server: {
        port: 1420,
        strictPort: true,
        host: host || false,
        watch: {
            ignored: ["**/src-tauri/**"],
        },
    },
    build: {
        target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari13",
        minify: !process.env.TAURI_ENV_DEBUG ? "esbuild" : false,
        sourcemap: !!process.env.TAURI_ENV_DEBUG,
        rollupOptions: {
            // FELIX ships two independent HTML entry points:
            //  - index.html     -> the main desktop window
            //  - companion.html -> the transparent anime Felix companion window
            input: {
                main: resolve(__dirname, "index.html"),
                companion: resolve(__dirname, "companion.html"),
            },
        },
    },
});
