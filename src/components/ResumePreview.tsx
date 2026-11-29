import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Columns2, Maximize2, Minus, Plus, Square } from 'lucide-react'
import type { ResumeState } from '../types/resume'
import { PAGE_W, SLOT, paginate, pagesHTML, slotHTML, type Layout } from '../lib/pagination'
import { ORIGINAL_TITLE, fileBase } from '../lib/exporters'
import { loadPageMode, savePageMode, type PageMode } from '../lib/storage'

export interface PreviewHandle {
  pagesHtml: () => string
  flush: () => void
}

interface Props {
  state: ResumeState
  visible: boolean
  printRef: RefObject<HTMLDivElement | null>
}

const MIN_ZOOM = 0.3
const MAX_ZOOM = 2.5
const GAP = 24
const clampZoom = (value: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value))

export const ResumePreview = forwardRef<PreviewHandle, Props>(function ResumePreview({ state, visible, printRef }, ref) {
  const measureRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const layoutRef = useRef<Layout | null>(null)
  // 缩放走 ref + requestAnimationFrame：触控板捏合每帧可发出十几个 wheel 事件，
  // 若每个都同步写 React state 并重排，会卡顿；连续值不量化，避免小增量被 round 吃掉。
  const zoomRef = useRef(1)
  const fitRef = useRef(true)
  const rafRef = useRef(0)
  const [zoomLabel, setZoomLabel] = useState(100)
  const [count, setCount] = useState(1)
  const [pageMode, setPageMode] = useState<PageMode>(() => loadPageMode())
  const pageModeRef = useRef(pageMode)
  pageModeRef.current = pageMode

  const applyZoom = () => {
    const width = scrollRef.current?.clientWidth
    if (!width || !boxRef.current || !innerRef.current) return
    const cols = pageModeRef.current === 'dual' ? 2 : 1
    const pageWidth = cols * PAGE_W + (cols - 1) * GAP
    const zoom = fitRef.current ? Math.min(1.3, clampZoom((width - 56) / pageWidth)) : zoomRef.current
    zoomRef.current = zoom
    const pages = layoutRef.current?.count ?? 1
    const rows = Math.ceil(pages / cols)
    boxRef.current.style.width = `${pageWidth * zoom}px`
    boxRef.current.style.height = `${rows * SLOT * zoom}px`
    innerRef.current.style.width = `${pageWidth}px`
    innerRef.current.style.display = cols > 1 ? 'grid' : 'block'
    innerRef.current.style.gridTemplateColumns = cols > 1 ? `repeat(${cols}, ${PAGE_W}px)` : ''
    innerRef.current.style.columnGap = cols > 1 ? `${GAP}px` : '0px'
    innerRef.current.style.transform = `scale(${zoom})`
    setZoomLabel(Math.round(zoom * 100))
  }

  const scheduleApply = () => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      applyZoom()
    })
  }

  const setZoom = (value: number) => {
    fitRef.current = false
    zoomRef.current = clampZoom(value)
    scheduleApply()
  }

  const recompute = () => {
    if (!measureRef.current || !innerRef.current) return null
    const layout = paginate(state, measureRef.current)
    layoutRef.current = layout
    innerRef.current.innerHTML = slotHTML(layout)
    if (printRef.current) printRef.current.innerHTML = pagesHTML(layout)
    setCount(layout.count)
    return layout
  }

  useLayoutEffect(() => {
    recompute()
    applyZoom()
    // 页面内容变化后重新测量与装箱
  }, [state])

  useLayoutEffect(() => {
    applyZoom()
  }, [count, visible, pageMode])

  useEffect(() => {
    const observer = new ResizeObserver(() => scheduleApply())
    if (scrollRef.current) observer.observe(scrollRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      // 触控板捏合 delta 通常只有 ±1~5，用足够的系数让每个事件都有可见变化；
      // 限制单步在 [0.75, 1.33]，鼠标滚轮一大步也不会直接跳到头。
      const raw = Math.exp(-event.deltaY * 0.015)
      const factor = Math.max(0.75, Math.min(1.33, raw))
      fitRef.current = false
      zoomRef.current = clampZoom(zoomRef.current * factor)
      scheduleApply()
    }
    const node = scrollRef.current
    node?.addEventListener('wheel', onWheel, { passive: false })
    return () => node?.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    const before = () => {
      recompute()
      document.title = fileBase(state)
    }
    const after = () => {
      if (printRef.current) printRef.current.innerHTML = ''
      document.title = ORIGINAL_TITLE
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [state, printRef])

  useEffect(() => {
    savePageMode(pageMode)
  }, [pageMode])

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  useImperativeHandle(ref, () => ({
    pagesHtml: () => (layoutRef.current ? pagesHTML(layoutRef.current) : ''),
    flush: () => { recompute() },
  }))

  return (
    <>
      <section className={visible ? 'relative min-w-0 flex-1 bg-[#ebe7e1]' : 'hidden'}>
        <div id="preview-bg" className="absolute inset-0" />
        <div id="previewScroll" ref={scrollRef} className="absolute inset-0 overflow-auto">
          <div className="w-max min-w-full p-7 pb-24">
            <div id="pagesBox" ref={boxRef} className="mx-auto">
              <div id="pagesInner" ref={innerRef} />
            </div>
          </div>
        </div>
        <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-stone-900/90 p-1 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur">
          <button className="zbtn" title="缩小" onClick={() => setZoom(zoomRef.current - 0.1)}><Minus className="size-4" /></button>
          <button className="min-w-12 rounded-full px-1 text-center text-xs font-medium tabular-nums hover:bg-white/10" title="重置为 100%" onClick={() => setZoom(1)}>{zoomLabel}%</button>
          <button className="zbtn" title="放大" onClick={() => setZoom(zoomRef.current + 0.1)}><Plus className="size-4" /></button>
          <span className="mx-1 h-4 w-px bg-white/15" />
          <button className="zbtn" title="适应宽度" onClick={() => { fitRef.current = true; scheduleApply() }}><Maximize2 className="size-3.5" /></button>
          <span className="mx-1 h-4 w-px bg-white/15" />
          <button className={`zbtn ${pageMode === 'single' ? 'bg-white/15 text-white' : ''}`} title="单页预览" onClick={() => setPageMode('single')}><Square className="size-3.5" /></button>
          <button className={`zbtn ${pageMode === 'dual' ? 'bg-white/15 text-white' : ''}`} title="双页预览" onClick={() => setPageMode('dual')}><Columns2 className="size-3.5" /></button>
          <span className="mx-1 h-4 w-px bg-white/15" />
          <span className="px-2.5 text-xs text-white/70">共 {count} 页</span>
        </div>
      </section>
      <div id="measureHost" ref={measureRef} />
    </>
  )
})
