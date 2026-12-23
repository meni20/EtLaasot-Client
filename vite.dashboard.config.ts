import { mergeConfig } from "vite";
import base from "./vite.ux.config";
import { brandingCss, selectBranding } from "./branding.config";
export default mergeConfig(base, {
  plugins: [
    {
      name: "dashboard-test-branding",
      resolveId(id) {
        if (id === "virtual:brand.css") return "\0dashboard-brand.css";
      },
      load(id) {
        if (id === "\0dashboard-brand.css")
          return brandingCss(selectBranding({ VITE_BRAND_THEME: "legacy" }));
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5198, strictPort: true },
  optimizeDeps: { entries: ["dashboard-demo.html"] },
  define: {
    "import.meta.env.VITE_SERVER_URL": JSON.stringify("http://127.0.0.1:5198"),
    "import.meta.env.VITE_PARENT_REGISTRATION_ENABLED": JSON.stringify("true"),
  },
});
