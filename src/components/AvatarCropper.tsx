import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'

interface Source {
  image: CanvasImageSource
  width: number
  height: number
}

type Mode = 'contain' | 'cover'
type Point = { x: number; y: number }

const PREVIEW = 280
const OUTPUT = 360

interface Props {
  file: File
  onClose: () => void
  onSave: (dataUrl: string) => void
  notify: (message: string) => void
}

function drawScale(width: number, height: number, size: number, mode: Mode, zoom: number) {
  const base = mode === 'contain' ? Math.min(size / width, size / height) : Math.max(size / width, size / height)
  return base * zoom
}

function centerOffset(width: number, height: number, size: number, mode: Mode, zoom: number): Point {
  const scale = drawScale(width, height, size, mode, zoom)
  return { x: (size - width * scale) / 2, y: (size - height * scale) / 2 }
}

function clampOffset(offset: Point, width: number, height: number, size: number, mode: Mode, zoom: number): Point {
  const scale = drawScale(width, height, size, mode, zoom)
  const rw = width * scale
  const rh = height * scale
  const xMin = rw <= size ? 0 : size - rw
  const xMax = rw <= size ? size - rw : 0
  const yMin = rh <= size ? 0 : size - rh
  const yMax = rh <= size ? size - rh : 0
  return {
    x: Math.min(xMax, Math.max(xMin, offset.x)),
    y: Math.min(yMax, Math.max(yMin, offset.y)),
  }
}

export function AvatarCropper({ file, onClose, onSave, notify }: Props) {
  const [source, setSource] = useState<Source | null>(null)
  const [mode, setMode] = useState<Mode>('contain')
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bitmapRef = useRef<ImageBitmap | null>(null)
  const urlRef = useRef<string | null>(null)
  const dragRef = useRef<{ x: number; y: number; offset: Point } | null>(null)
  const notifyRef = useRef(notify)
  notifyRef.current = notify

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
          if (cancelled) {
            bitmap.close()
            return
          }
          bitmapRef.current = bitmap
          setSource({ image: bitmap, width: bitmap.width, height: bitmap.height })
          setOffset(centerOffset(bitmap.width, bitmap.height, PREVIEW, 'contain', 1))
          return
        } catch {
          // 浏览器不支持该选项时回退到 Image 加载
        }
      }
      const url = URL.createObjectURL(file)
      urlRef.current = url
      const image = new Image()
      image.onload = () => {
        if (cancelled) return
        setSource({ image, width: image.naturalWidth, height: image.naturalHeight })
        setOffset(centerOffset(image.naturalWidth, image.naturalHeight, PREVIEW, 'contain', 1))
      }
      image.onerror = () => {
        if (!cancelled) notifyRef.current('图片读取失败，请换一张图片')
      }
      image.src = url
    }
    void load()
    return () => {
      cancelled = true
      bitmapRef.current?.close()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [file])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !source) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, PREVIEW, PREVIEW)
    const scale = drawScale(source.width, source.height, PREVIEW, mode, zoom)
    ctx.drawImage(source.image, offset.x, offset.y, source.width * scale, source.height * scale)
  }, [source, mode, zoom, offset])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const changeMode = (next: Mode) => {
    setMode(next)
    setZoom(1)
    if (source) setOffset(centerOffset(source.width, source.height, PREVIEW, next, 1))
  }

  const changeZoom = (next: number) => {
    const value = Math.min(3, Math.max(1, Math.round(next * 100) / 100))
    if (source) {
      const ratio = value / zoom
      const raw = {
        x: PREVIEW / 2 + (offset.x - PREVIEW / 2) * ratio,
        y: PREVIEW / 2 + (offset.y - PREVIEW / 2) * ratio,
      }
      setOffset(clampOffset(raw, source.width, source.height, PREVIEW, mode, value))
    }
    setZoom(value)
  }

  const reset = () => {
    setZoom(1)
    if (source) setOffset(centerOffset(source.width, source.height, PREVIEW, mode, 1))
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!source) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY, offset }
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag || !source) return
    setOffset(clampOffset(
      { x: drag.offset.x + event.clientX - drag.x, y: drag.offset.y + event.clientY - drag.y },
      source.width, source.height, PREVIEW, mode, zoom,
    ))
  }

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const save = () => {
    if (!source) return
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = OUTPUT
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      notifyRef.current('头像处理失败，请重试')
      return
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, OUTPUT, OUTPUT)
    const ratio = OUTPUT / PREVIEW
    const scale = drawScale(source.width, source.height, OUTPUT, mode, zoom)
    ctx.drawImage(source.image, offset.x * ratio, offset.y * ratio, source.width * scale, source.height * scale)
    onSave(canvas.toDataURL('image/jpeg', 0.9))
  }

  return createPortal(
    <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="w-full max-w-[420px] rounded-2xl border border-stone-200 bg-white shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-stone-900">调整头像</h3>
            <p className="mt-0.5 text-xs text-stone-500">拖动图片调整位置，缩放时不会丢失内容</p>
          </div>
          <button className="icon-btn" title="关闭" onClick={onClose}><X className="size-4" /></button>
        </div>
        <div className="p-5">
          <div className="mx-auto w-[280px] max-w-full">
            <canvas
              ref={canvasRef}
              width={PREVIEW}
              height={PREVIEW}
              className="aspect-square w-full touch-none cursor-move rounded-2xl border border-stone-200 bg-white shadow-inner"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          </div>

          <div className="mt-4 flex rounded-xl bg-stone-100 p-1 text-[13px]">
            {([
              ['contain', '完整显示', '整张图片放进头像框，不裁剪'],
              ['cover', '填满裁剪', '拖动手柄选择保留的区域'],
            ] as [Mode, string, string][]).map(([id, label, hint]) => (
              <button
                key={id}
                title={hint}
                className={`flex-1 rounded-lg py-1.5 font-medium transition ${mode === id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}
                onClick={() => changeMode(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button className="icon-btn" title="缩小" onClick={() => changeZoom(zoom - 0.1)}><ZoomOut className="size-4" /></button>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              className="h-1 flex-1 accent-stone-900"
              onChange={(event) => changeZoom(Number(event.target.value))}
            />
            <button className="icon-btn" title="放大" onClick={() => changeZoom(zoom + 0.1)}><ZoomIn className="size-4" /></button>
            <button className="icon-btn" title="重置" onClick={reset}><RotateCcw className="size-3.5" /></button>
          </div>
          <p className="mt-2 flex items-center gap-1 text-[11px] text-stone-400"><Move className="size-3" />{mode === 'contain' ? '默认保留整张图片；放大后可拖动选取局部' : '拖动可移动保留区域，缩放到 1× 显示完整图片'}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-stone-100 px-5 py-3">
          <button className="btn btn-ghost" onClick={onClose}>取消</button>
          <button className="btn btn-dark disabled:opacity-40" disabled={!source} onClick={save}>保存头像</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
