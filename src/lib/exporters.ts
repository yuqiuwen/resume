import type { ResumeState } from '../types/resume'
import resumeCss from '../styles/resume.css?raw'
import { esc, PAGE_W } from './pagination'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function fileBase(state: ResumeState): string {
  const name = state.profile.name.trim() || '我的'
  const title = state.profile.title.trim()
  return title ? `${name}-${title}` : name
}

export function safeFilename(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, '_').trim() || 'resume'
}

export function exportJson(state: ResumeState) {
  const payload = {
    app: 'resume-studio', version: 1, exportedAt: new Date().toISOString(), data: state,
  }
  download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }), `${safeFilename(fileBase(state))}.json`)
}

export function exportHtml(state: ResumeState, pagesHtml: string) {
  const doc = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fileBase(state))}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=LXGW+WenKai&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Serif+4:wght@400;600;700&display=swap" rel="stylesheet">
<style>${resumeCss}
html{background:#ebe7e1}body{margin:0;padding:32px 0}
.pages{display:flex;flex-direction:column;align-items:center;gap:28px}
.page{box-shadow:0 1px 2px rgba(40,30,20,.06),0 10px 40px -10px rgba(40,30,20,.22)}
@page{size:A4;margin:0}
@media print{html{background:#fff}body{padding:0}.pages{display:block}.page{box-shadow:none;break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}}
</style></head><body><div class="pages">${pagesHtml}</div></body></html>`
  download(new Blob([doc], { type: 'text/html;charset=utf-8' }), `${safeFilename(fileBase(state))}.html`)
}

/**
 * 用浏览器原生渲染导出：把页面 DOM 序列化进 SVG foreignObject，再由浏览器自己绘制到 canvas。
 * 预览和导出走同一套布局引擎，因此不再需要任何针对导出库的像素补偿。
 */
function pageToSvg(pageHtml: string, width: number, height: number): string {
  // HTML 序列化出来的 void 元素没有自闭合，SVG 走 XML 解析会直接失败
  const xmlHtml = pageHtml.replace(/<(img|br|hr|input|meta|link)\b([^>]*?)\s*\/?>/gi, '<$1$2/>')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;background:#fff;overflow:hidden"><style><![CDATA[${resumeCss}]]></style>${xmlHtml}</div></foreignObject></svg>`
}

function renderPage(svg: string, width: number, height: number, scale: number): Promise<HTMLCanvasElement> {
  // blob URL 的 SVG 会把 canvas 标记为 tainted，data URL 不会
  const bytes = new TextEncoder().encode(svg)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const url = `data:image/svg+xml;base64,${btoa(binary)}`
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('画布初始化失败'))
        return
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas)
    }
    image.onerror = () => reject(new Error('图片渲染失败'))
    image.src = url
  })
}

function saveCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) download(blob, filename)
      resolve()
    }, 'image/png')
  })
}

export type PngExportMode = 'long' | 'pages'

/** mode=long：一张连续长图；mode=pages：每页一张 A4 图片 */
export async function exportPng(state: ResumeState, html: string, mode: PngExportMode = 'long'): Promise<number> {
  const host = document.createElement('div')
  host.className = 'export-root'
  host.innerHTML = html
  document.body.appendChild(host)
  try {
    await document.fonts?.ready
    const pages = host.querySelectorAll<HTMLElement>('.page')
    if (!pages.length) throw new Error('没有可导出的页面')
    const canvases: HTMLCanvasElement[] = []
    for (const page of pages) {
      const width = PAGE_W
      const height = Math.ceil(page.getBoundingClientRect().height)
      canvases.push(await renderPage(pageToSvg(page.outerHTML, width, height), width, height, 2))
    }
    if (mode === 'pages') {
      const base = safeFilename(fileBase(state))
      for (let index = 0; index < canvases.length; index++) {
        await saveCanvas(canvases[index], `${base}-${index + 1}.png`)
        if (index < canvases.length - 1) await new Promise((resolve) => setTimeout(resolve, 300))
      }
      return canvases.length
    }
    const merged = document.createElement('canvas')
    merged.width = canvases[0].width
    merged.height = canvases.reduce((sum, canvas) => sum + canvas.height, 0)
    const ctx = merged.getContext('2d')
    if (!ctx) throw new Error('画布初始化失败')
    let y = 0
    for (const canvas of canvases) {
      ctx.drawImage(canvas, 0, y)
      y += canvas.height
    }
    await saveCanvas(merged, `${safeFilename(fileBase(state))}.png`)
    return 1
  } finally {
    host.remove()
  }
}

export function exportPdf() {
  window.print()
}

export const ORIGINAL_TITLE = document.title
