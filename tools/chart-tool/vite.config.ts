import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));

// 独立于主站的构建：file:// 加载需要 base './'
export default defineConfig({
  root,
  base: "./",
  plugins: [
    react(),
    {
      // file:// 下不能加载 ES module 脚本：输出普通脚本并放到 body 末尾
      name: "classic-script",
      enforce: "post",
      transformIndexHtml(html) {
        const tags: string[] = [];
        const out = html
          .replace(/<script type="module" crossorigin (src="[^"]+")><\/script>\s*/g, (_m, src: string) => {
            tags.push(`<script defer ${src}></script>`);
            return "";
          })
          .replace(/ crossorigin/g, "");
        const done = out.replace("</head>", `${tags.join("")}</head>`);
        // JUCE 内嵌界面只加载程序自带的内容，且原生桥接靠宿主注入脚本：不加页面 CSP
        return process.env["CHART_TOOL_UI_OUT"]
          ? done.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, "")
          : done;
      },
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  build: {
    // CHART_TOOL_UI_OUT：JUCE 桌面程序的内嵌界面目录（native/chart-tool/ui）
    outDir: process.env["CHART_TOOL_UI_OUT"]
      ? resolve(process.env["CHART_TOOL_UI_OUT"])
      : fileURLToPath(new URL("../../electron/chart-tool/dist", import.meta.url)),
    emptyOutDir: true,
    // macOS 上是系统 WebKit，不能只按 Chrome 出代码
    target: ["chrome110", "safari15"],
    modulePreload: false,
    rollupOptions: { output: { format: "iife", inlineDynamicImports: true } },
  },
});
