import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages 项目站点路径：https://yuqiuwen.github.io/resume/
// 若部署到其它路径，只改这里即可
const BASE = '/resume/'

export default defineConfig({
  base: BASE,
  plugins: [react(), tailwindcss()],
  server: {
    port: 5180,
    strictPort: true,
  },
})
