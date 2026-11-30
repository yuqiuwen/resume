import { useEffect, useRef, useState } from 'react'
import {
  Braces, ChevronDown, Code2, Columns2, Download, Eye, Image as ImageIcon, Images,
  Palette, Pencil, Printer, Upload,
} from 'lucide-react'
import type { ResumeState, ViewMode } from './types/resume'
import { sampleState } from './data/sample'
import { loadState, loadView, saveState, saveView } from './lib/storage'
import { parseResumeJson } from './lib/validate'
import logo from './assets/logo.jpg'
import { continuousHtml } from './lib/pagination'
import { exportHtml, exportJson, exportPdf, exportPng } from './lib/exporters'
import { EditorPanel, type ToastAction } from './components/EditorPanel'
import { ResumePreview, type PreviewHandle } from './components/ResumePreview'
import { StylePanel } from './components/StylePanel'

interface Toast {
  id: number
  message: string
  action?: ToastAction
}

const MODES: { id: ViewMode; label: string; icon: typeof Pencil }[] = [
  { id: 'edit', label: '编辑', icon: Pencil },
  { id: 'preview', label: '预览', icon: Eye },
  { id: 'split', label: '对比', icon: Columns2 },
]

export default function App() {
  const [state, setState] = useState<ResumeState>(() => loadState() ?? sampleState())
  const [view, setView] = useState<ViewMode>(() => loadView() ?? (window.innerWidth >= 1024 ? 'split' : 'edit'))
  const [narrow, setNarrow] = useState(() => window.innerWidth < 1024)
  const [popup, setPopup] = useState<'style' | 'export' | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [exporting, setExporting] = useState(false)
  const previewRef = useRef<PreviewHandle>(null)
  const printRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const toastId = useRef(0)

  const effectiveView: ViewMode = view === 'split' && narrow ? 'edit' : view

  useEffect(() => { saveState(state) }, [state])
  useEffect(() => { saveView(view) }, [view])
  // 子组件布局效应先于同级 printRoot 的 ref 挂载，这里补一次同步
  useEffect(() => { previewRef.current?.flush() }, [state])

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 1024)
    const onOutside = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('[data-pop-root]')) setPopup(null)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPopup(null) }
    window.addEventListener('resize', onResize)
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const notify = (message: string, action?: ToastAction, ms?: number) => {
    const id = ++toastId.current
    setToasts((list) => [...list, { id, message, action }])
    window.setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), ms ?? (action ? 4500 : 2400))
  }

  const handleImport = async (file: File) => {
    try {
      const next = parseResumeJson(await file.text())
      const previous = state
      setState(next)
      notify('导入成功', { label: '撤销', run: () => setState(previous) })
    } catch (error) {
      notify(`导入失败：${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  const runExport = async (kind: 'pdf' | 'png-long' | 'png-pages' | 'html' | 'json') => {
    setPopup(null)
    previewRef.current?.flush()
    if (exporting && (kind === 'png-long' || kind === 'png-pages')) return
    if (kind === 'pdf') {
      notify('打印窗口中选择「另存为 PDF」· 纸张 A4 · 边距「无」· 勾选「背景图形」', undefined, 6000)
      window.setTimeout(() => exportPdf(), 350)
      return
    }
    if (kind === 'json') {
      exportJson(state)
      return
    }
    const html = previewRef.current?.pagesHtml() ?? ''
    if (kind === 'html') {
      exportHtml(state, html)
      return
    }
    setExporting(true)
    notify('正在生成图片…')
    try {
      if (kind === 'png-long') {
        await exportPng(state, continuousHtml(state), 'long')
        notify('长图已导出')
      } else {
        const count = await exportPng(state, html, 'pages')
        notify(`已按页导出 ${count} 张图片`)
      }
    } catch (error) {
      notify(`导出失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <div className="no-print flex h-screen flex-col">
        <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-[#faf8f5]/90 px-4 md:backdrop-blur">
          <div className="flex items-center gap-2.5">
            <img src={logo} alt="简历工坊" className="size-9 shrink-0 rounded-[10px] object-cover" />
            <div className="hidden leading-tight sm:block">
              <div className="font-serif text-[15px] font-semibold tracking-wide">简历工坊</div>
              <div className="text-[9.5px] uppercase tracking-[.2em] text-stone-400">Resume Studio</div>
            </div>
          </div>

          <div className="flex rounded-xl bg-stone-200/60 p-1 text-[13px]">
            {MODES.map((mode) => {
              const Icon = mode.icon
              return (
                <button
                  key={mode.id}
                  data-view={mode.id}
                  data-on={view === mode.id}
                  title={mode.label}
                  aria-label={mode.label}
                  className={`seg-btn ${mode.id === 'split' ? 'max-lg:hidden' : ''}`}
                  onClick={() => setView(mode.id)}
                >
                  <Icon className="size-3.5" /><span className="hidden sm:inline">{mode.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative" data-pop-root>
              <button data-pop="style" title="样式设置" className="btn btn-ghost" onClick={() => setPopup(popup === 'style' ? null : 'style')}>
                <Palette className="size-4" /><span className="hidden md:inline">样式</span>
              </button>
              {popup === 'style' && (
                <div className="fixed inset-x-3 top-16 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-stone-200 bg-white shadow-[0_20px_60px_-15px_rgba(40,30,20,.3)] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-[340px]">
                  <StylePanel style={state.style} onChange={(style) => setState((current) => ({ ...current, style }))} />
                </div>
              )}
            </div>
            <button className="btn btn-ghost" title="导入" aria-label="导入" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" /><span className="hidden md:inline">导入</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleImport(file)
                event.target.value = ''
              }}
            />
            <div className="relative" data-pop-root>
              <button data-pop="export" className="btn btn-dark" title="导出" aria-label="导出" onClick={() => setPopup(popup === 'export' ? null : 'export')}>
                <Download className="size-4" /><span className="hidden sm:inline">导出</span><ChevronDown className="hidden size-3.5 opacity-70 sm:block" />
              </button>
              {popup === 'export' && (
                <div className="fixed inset-x-3 top-16 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-stone-200 bg-white p-1.5 shadow-[0_20px_60px_-15px_rgba(40,30,20,.3)] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-[300px]">
                  <button data-export="pdf" className="menu-item" onClick={() => void runExport('pdf')}>
                    <Printer className="mt-0.5 size-4 text-stone-500" />
                    <span><b className="block text-[13px] font-medium">PDF</b><span className="text-xs text-stone-400">调用浏览器打印 · A4 自动分页</span></span>
                  </button>
                  <button data-export="png-long" className="menu-item" onClick={() => void runExport('png-long')}>
                    <ImageIcon className="mt-0.5 size-4 text-stone-500" />
                    <span><b className="block text-[13px] font-medium">图片 · 长图</b><span className="text-xs text-stone-400">连续排版，无分页与页码 · PNG 2×</span></span>
                  </button>
                  <button data-export="png-pages" className="menu-item" onClick={() => void runExport('png-pages')}>
                    <Images className="mt-0.5 size-4 text-stone-500" />
                    <span><b className="block text-[13px] font-medium">图片 · 按页</b><span className="text-xs text-stone-400">每页一张 A4 图片，保留页码 · PNG 2×</span></span>
                  </button>
                  <button data-export="html" className="menu-item" onClick={() => void runExport('html')}>
                    <Code2 className="mt-0.5 size-4 text-stone-500" />
                    <span><b className="block text-[13px] font-medium">HTML</b><span className="text-xs text-stone-400">单文件 · 可直接打开或打印</span></span>
                  </button>
                  <button data-export="json" className="menu-item" onClick={() => void runExport('json')}>
                    <Braces className="mt-0.5 size-4 text-stone-500" />
                    <span><b className="block text-[13px] font-medium">JSON</b><span className="text-xs text-stone-400">备份数据 · 可再次导入</span></span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="relative flex min-h-0 flex-1">
          <section className={
            effectiveView === 'preview'
              ? 'hidden'
              : effectiveView === 'edit'
                ? 'min-w-0 flex-1 overflow-y-auto bg-[#faf8f5]'
                : 'w-[46%] max-w-[600px] min-w-[400px] shrink-0 overflow-y-auto border-r border-stone-200 bg-[#faf8f5]'
          }>
            <EditorPanel state={state} onChange={setState} notify={notify} />
          </section>
          <ResumePreview ref={previewRef} state={state} visible={effectiveView !== 'edit'} printRef={printRef} />
        </main>
      </div>

      <div id="printRoot" ref={printRef} />

      <div id="toasts" className="no-print pointer-events-none fixed left-1/2 top-16 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast-in pointer-events-auto flex max-w-[90vw] items-center gap-3 rounded-full bg-stone-900 px-4 py-2 text-[13px] text-white shadow-xl">
            <span>{toast.message}</span>
            {toast.action && (
              <button
                className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium hover:bg-white/25"
                onClick={() => { toast.action?.run(); setToasts((list) => list.filter((item) => item.id !== toast.id)) }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
