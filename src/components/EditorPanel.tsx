import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  ArrowDown, ArrowUp, ChevronDown, ChevronsDownUp, ChevronsUpDown, Copy, Eye, EyeOff, GripVertical,
  Plus, Trash2, Upload, UserRound,
} from 'lucide-react'
import {
  ITEM_KEYS, SCHEMA, SECTION_IDS, uid,
  type ResumeState, type SectionId, type ItemSectionId, type AnyItem, type SectionConfig,
} from '../types/resume'
import { blankState, sampleState } from '../data/sample'
import { AvatarCropper } from './AvatarCropper'

export interface ToastAction {
  label: string
  run: () => void
}

interface Props {
  state: ResumeState
  onChange: (next: ResumeState) => void
  notify: (message: string, action?: ToastAction) => void
}

interface DragInfo {
  kind: 'section' | 'item'
  id: string
  sec?: ItemSectionId
  node: HTMLElement
  target?: HTMLElement
  after?: boolean
}

const autosize = (element: HTMLTextAreaElement) => {
  element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight + 2, 380)}px`
}

function move<T>(array: T[], from: number, direction: number) {
  const to = from + direction
  if (from < 0 || to < 0 || to >= array.length) return
  ;[array[from], array[to]] = [array[to], array[from]]
}

export function EditorPanel({ state, onChange, notify }: Props) {
  const [openSec, setOpenSec] = useState<Set<SectionId>>(() => new Set(SECTION_IDS))
  const [openItem, setOpenItem] = useState<Set<string>>(() => new Set(state.items.work[0] ? [state.items.work[0].id] : []))
  const editorRef = useRef<HTMLDivElement>(null)
  const avatarRef = useRef<HTMLInputElement>(null)
  const dragRef = useRef<DragInfo | null>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)

  useEffect(() => {
    editorRef.current?.querySelectorAll<HTMLTextAreaElement>('textarea').forEach(autosize)
  })

  const update = (mutate: (draft: ResumeState) => void) => {
    const draft = structuredClone(state)
    mutate(draft)
    onChange(draft)
  }

  const withUndo = (message: string, mutate: (draft: ResumeState) => void) => {
    const snapshot = JSON.stringify(state)
    update(mutate)
    notify(message, { label: '撤销', run: () => onChange(JSON.parse(snapshot) as ResumeState) })
  }

  const toggleSet = <T extends string>(set: Set<T>, value: T) => {
    const next = new Set(set)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  }

  const allItemIds = ITEM_KEYS.flatMap((id) => state.items[id].map((item) => item.id))
  const allExpanded = openSec.size === SECTION_IDS.length && allItemIds.every((id) => openItem.has(id))
  const toggleAll = () => {
    if (allExpanded) {
      setOpenSec(new Set())
      setOpenItem(new Set())
    } else {
      setOpenSec(new Set(SECTION_IDS))
      setOpenItem(new Set(allItemIds))
    }
  }

  const clearMarks = () => {
    editorRef.current?.querySelectorAll('.drop-before,.drop-after').forEach((node) => {
      node.classList.remove('drop-before', 'drop-after')
    })
  }

  const endDrag = () => {
    clearMarks()
    const drag = dragRef.current
    if (drag) {
      drag.node.draggable = false
      drag.node.classList.remove('is-dragging')
    }
    dragRef.current = null
  }

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    const card = (event.target as HTMLElement).closest<HTMLElement>('[data-drag]')
    if (!card || !card.draggable) return
    dragRef.current = {
      kind: card.dataset.drag as DragInfo['kind'],
      sec: card.dataset.sec as ItemSectionId | undefined,
      id: card.dataset.id ?? '',
      node: card,
    }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', card.dataset.id ?? '')
    requestAnimationFrame(() => {
      if (dragRef.current?.node === card) card.classList.add('is-dragging')
    })
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    let target = (event.target as HTMLElement).closest<HTMLElement>('[data-drag]')
    while (target && !(target.dataset.drag === drag.kind && (drag.kind === 'section' || target.dataset.sec === drag.sec))) {
      target = target.parentElement?.closest<HTMLElement>('[data-drag]') ?? null
    }
    clearMarks()
    drag.target = undefined
    if (!target || target === drag.node) return
    event.preventDefault()
    const rect = target.getBoundingClientRect()
    drag.after = event.clientY > rect.top + rect.height / 2
    drag.target = target
    target.classList.add(drag.after ? 'drop-after' : 'drop-before')
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag?.target) return
    event.preventDefault()
    const { kind, id, target, after } = drag
    withUndo('已调整顺序', (draft) => {
      const array: { id: string }[] = kind === 'section' ? draft.sections : draft.items[drag.sec as ItemSectionId]
      const from = array.findIndex((item) => item.id === id)
      const [moved] = array.splice(from, 1)
      let to = array.findIndex((item) => item.id === target.dataset.id)
      if (after) to += 1
      array.splice(to, 0, moved as never)
    })
    endDrag()
  }

  const handleAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('请选择图片文件')
      return
    }
    setCropFile(file)
  }

  const saveAvatar = (dataUrl: string) => {
    setCropFile(null)
    update((draft) => {
      draft.profile.avatar = dataUrl
      draft.profile.showAvatar = true
    })
    notify('头像已更新')
  }

  const input = (value: string, onChangeValue: (value: string) => void, placeholder = '') => (
    <input className="inp" value={value} placeholder={placeholder} onChange={(event) => onChangeValue(event.target.value)} />
  )

  const profileCard = () => {
    const profile = state.profile
    const field = (key: 'name' | 'title' | 'email' | 'phone' | 'location' | 'website', label: string, placeholder: string) => (
      <label className="block">
        <span className="lbl">{label}</span>
        {input(profile[key], (value) => update((draft) => { draft.profile[key] = value }), placeholder)}
      </label>
    )
    const hasAvatar = !!profile.avatar
    return (
      <div className="card p-4">
        <div className="mb-3 text-[13px] font-semibold">基本信息</div>
        <div className="mb-4 flex items-center gap-3.5">
          <div
            className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-stone-100 text-stone-300 ring-1 ring-stone-200"
            style={hasAvatar ? { background: `url('${profile.avatar}') center/cover` } : undefined}
          >
            {hasAvatar ? null : <UserRound className="size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <button className="btn h-8 border border-stone-200 bg-white px-3 text-xs text-stone-700 hover:bg-stone-50" onClick={() => avatarRef.current?.click()}>
                <Upload className="size-3.5" />{hasAvatar ? '更换头像' : '上传头像'}
              </button>
              <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(event) => void handleAvatar(event)} />
              {hasAvatar && (
                <button className="text-xs text-stone-400 underline-offset-2 hover:text-stone-700 hover:underline" onClick={() => update((draft) => { draft.profile.avatar = ''; draft.profile.showAvatar = false })}>移除</button>
              )}
            </div>
            <div className={`mt-2 flex items-center gap-2 ${hasAvatar ? '' : 'opacity-40'}`}>
              <button
                role="switch"
                aria-checked={profile.showAvatar}
                disabled={!hasAvatar}
                onClick={() => update((draft) => { draft.profile.showAvatar = !draft.profile.showAvatar })}
                className={`relative h-5 w-9 rounded-full transition ${profile.showAvatar ? 'bg-stone-900' : 'bg-stone-300'}`}
              >
                <i className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${profile.showAvatar ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
              <span className="text-xs text-stone-500">在简历中显示头像（可选）</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('name', '姓名', '你的姓名')}
          {field('title', '职位 / 定位', '如：高级产品设计师')}
          {field('email', '邮箱', 'name@example.com')}
          {field('phone', '电话', '')}
          {field('location', '所在地', '')}
          {field('website', '网站 / 作品集', '')}
        </div>
      </div>
    )
  }

  const itemCard = (section: ItemSectionId, item: AnyItem, index: number, total: number) => {
    const schema = SCHEMA[section]
    const isOpen = openItem.has(item.id)
    return (
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 transition" data-drag="item" data-sec={section} data-id={item.id}>
        <div className="flex items-center gap-0.5 py-1 pl-1 pr-1.5">
          <button
            className="icon-btn"
            title="拖动排序"
            onMouseDown={(event) => {
              const card = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-drag]')
              if (card) card.draggable = true
            }}
          >
            <GripVertical className="size-4" />
          </button>
          <button className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left" onClick={() => setOpenItem(toggleSet(openItem, item.id))}>
            <span className="truncate text-[13px] font-medium">{item[schema.primary] || '未命名'}</span>
            <span className="truncate text-xs text-stone-400">{item[schema.secondary]}</span>
            <span className={`ml-auto shrink-0 text-stone-300 transition ${isOpen ? 'rotate-180' : ''}`}><ChevronDown className="size-3.5" /></span>
          </button>
          <button className="icon-btn" title="上移" disabled={index === 0} onClick={() => withUndo('已上移', (draft) => {
            move(draft.items[section] as { id: string }[], index, -1)
          })}><ArrowUp className="size-3.5" /></button>
          <button className="icon-btn" title="下移" disabled={index === total - 1} onClick={() => withUndo('已下移', (draft) => {
            move(draft.items[section] as { id: string }[], index, 1)
          })}><ArrowDown className="size-3.5" /></button>
          <button className="icon-btn" title="复制" onClick={() => withUndo('已复制', (draft) => {
            const array = draft.items[section] as { id: string }[]
            const copy = { ...array[index], id: uid() }
            array.splice(index + 1, 0, copy as never)
            setOpenItem((prev) => new Set(prev).add(copy.id))
          })}><Copy className="size-3.5" /></button>
          <button className="icon-btn hover:!bg-red-50 hover:!text-red-600" title="删除" onClick={() => withUndo('已删除', (draft) => {
            (draft.items[section] as { id: string }[]).splice(index, 1)
          })}><Trash2 className="size-3.5" /></button>
        </div>
        {isOpen && (
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200/70 p-3">
            {schema.fields.map((field) => (
              <label key={field.key} className={`block ${field.span === 'area' || field.span === 'wide' ? 'col-span-2' : ''}`}>
                <span className="lbl">{field.label}</span>
                {field.span === 'area' ? (
                  <textarea className="inp" rows={3} value={item[field.key] ?? ''} placeholder={field.placeholder} onChange={(event) => update((draft) => {
                    const target = draft.items[section].find((entry) => entry.id === item.id)
                    if (target) target[field.key] = event.target.value
                  })} />
                ) : input(item[field.key] ?? '', (value) => update((draft) => {
                  const target = draft.items[section].find((entry) => entry.id === item.id)
                  if (target) target[field.key] = value
                }), field.placeholder)}
              </label>
            ))}
          </div>
        )}
      </div>
    )
  }

  const sectionCard = (section: SectionConfig, index: number) => {
    const isOpen = openSec.has(section.id)
    const isSummary = section.id === 'summary'
    const list = isSummary ? null : (state.items[section.id as ItemSectionId] as AnyItem[])
    return (
      <div className={`card transition ${section.visible ? '' : 'opacity-60'}`} data-drag="section" data-id={section.id}>
        <div className="flex items-center gap-0.5 py-2 pl-1.5 pr-2">
          <button
            className="icon-btn"
            title="拖动调整板块顺序"
            onMouseDown={(event) => {
              const card = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-drag]')
              if (card) card.draggable = true
            }}
          >
            <GripVertical className="size-3.5" />
          </button>
          <input
            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-semibold outline-none transition hover:bg-stone-100 focus:bg-stone-100"
            value={section.title}
            title="点击可重命名"
            onChange={(event) => update((draft) => {
              const target = draft.sections.find((entry) => entry.id === section.id)
              if (target) target.title = event.target.value
            })}
          />
          {list && <span className="mr-1 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] tabular-nums text-stone-500">{list.length}</span>}
          <button
            className="icon-btn"
            title={section.visible ? '在简历中隐藏' : '在简历中显示'}
            onClick={() => withUndo(section.visible ? '已隐藏板块' : '已显示板块', (draft) => {
              const target = draft.sections.find((entry) => entry.id === section.id)
              if (target) target.visible = !target.visible
            })}
          >
            {section.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          </button>
          <button className="icon-btn" title="上移板块" disabled={index === 0} onClick={() => withUndo('已上移板块', (draft) => move(draft.sections, index, -1))}><ArrowUp className="size-3.5" /></button>
          <button className="icon-btn" title="下移板块" disabled={index === state.sections.length - 1} onClick={() => withUndo('已下移板块', (draft) => move(draft.sections, index, 1))}><ArrowDown className="size-3.5" /></button>
          <button className="icon-btn" title={isOpen ? '收起' : '展开'} onClick={() => setOpenSec(toggleSet(openSec, section.id))}>
            <span className={`transition ${isOpen ? 'rotate-180' : ''}`}><ChevronDown className="size-3.5" /></span>
          </button>
        </div>
        {isOpen && (
          isSummary ? (
            <div className="border-t border-stone-100 p-3">
              <textarea
                className="inp"
                rows={3}
                placeholder="用 2–3 句话概括你的优势与定位…"
                value={state.summary}
                onChange={(event) => update((draft) => { draft.summary = event.target.value })}
              />
            </div>
          ) : (
            <div className="space-y-2 border-t border-stone-100 p-3">
              {list?.map((item, itemIndex) => itemCard(section.id as ItemSectionId, item, itemIndex, list.length))}
              <button
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 text-[13px] text-stone-500 transition hover:border-stone-500 hover:bg-stone-50 hover:text-stone-900"
                onClick={() => withUndo('已添加', (draft) => {
                  const schema = SCHEMA[section.id as ItemSectionId]
                  const built: Record<string, string> = { id: uid() }
                  for (const field of schema.fields) built[field.key] = ''
                  ;(draft.items[section.id as ItemSectionId] as AnyItem[]).push(built as AnyItem)
                })}
              >
                <Plus className="size-3.5" />{SCHEMA[section.id as ItemSectionId].add}
              </button>
            </div>
          )
        )}
      </div>
    )
  }

  return (
    <div
      ref={editorRef}
      className="mx-auto w-full max-w-[640px] space-y-3 px-5 py-6"
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnd={endDrag}
    >
      {profileCard()}
      <div className="flex items-center justify-between px-1 pt-3">
        <div className="flex items-center gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[.16em] text-stone-400">内容板块</h3>
          <button
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900"
            title={allExpanded ? '收起全部板块与条目' : '展开全部板块与条目'}
            onClick={toggleAll}
          >
            {allExpanded ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}
            {allExpanded ? '全部收起' : '全部展开'}
          </button>
        </div>
        <p className="hidden items-center gap-1 text-[11px] text-stone-400 sm:flex">
          拖动 <GripVertical className="-mt-0.5 inline size-3" /> 或点箭头调整顺序
        </p>
      </div>
      {state.sections.map(sectionCard)}
      <div className="flex flex-col items-center gap-1.5 pb-8 pt-4 text-xs text-stone-400">
        <div className="flex gap-3">
          <button className="hover:text-stone-700" onClick={() => {
            if (!window.confirm('载入示例数据将替换当前内容（可撤销），继续吗？')) return
            withUndo('已载入示例', (draft) => {
              const style = draft.style
              Object.assign(draft, sampleState())
              draft.style = style
            })
          }}>载入示例</button>
          <span>·</span>
          <button className="hover:text-stone-700" onClick={() => {
            if (!window.confirm('清空所有内容（可撤销），继续吗？')) return
            withUndo('已清空', (draft) => {
              const style = draft.style
              Object.assign(draft, blankState())
              draft.style = style
            })
          }}>清空全部</button>
        </div>
        <div>内容自动保存在本地浏览器，不会上传</div>
      </div>
      {cropFile && (
        <AvatarCropper
          file={cropFile}
          onClose={() => setCropFile(null)}
          onSave={saveAvatar}
          notify={notify}
        />
      )}
    </div>
  )
}
