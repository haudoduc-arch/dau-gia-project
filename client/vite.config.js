/** Cấu hình Vite, plugin giao diện và thông tin phiên bản công khai của bản deploy Render. */
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Chỉ xuất tên repo, nhánh và commit để kiểm tra bản deploy; không xuất biến bí mật.
function deploymentMetadata() {
  return {
    name: "deployment-metadata",
    generateBundle() {
      if (process.env.RENDER !== "true") return;
      this.emitFile({
        type: "asset",
        fileName: "deployment.json",
        source: JSON.stringify({
          repository: process.env.RENDER_GIT_REPO_SLUG || null,
          branch: process.env.RENDER_GIT_BRANCH || null,
          commit: process.env.RENDER_GIT_COMMIT || null,
        }),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), deploymentMetadata()],
});
