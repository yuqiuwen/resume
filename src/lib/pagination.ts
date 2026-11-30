import { effectiveAlign, cleanFontStack, DEFAULT_FONT_CN, DEFAULT_FONT_EN, SERIF_FONT_CN, type ResumeState, type SectionId } from '../types/resume'

export const PAGE_W = 794
export const PAGE_H = 1122
export const SLOT = PAGE_H + 28

type AtomKind = 'head' | 'title' | 'item'
interface Atom {
  kind: AtomKind
  html: string
  height?: number
  last?: boolean
}

export interface Layout {
  pages: Atom[][]
  css: string
  tpl: string
  count: number
}

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c] as string)
}

const rich = (value: unknown): string => esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

const splitList = (value: unknown): string[] => String(value || '').split(/[,，、;；]/).map((s) => s.trim()).filter(Boolean)

const ICONS: Record<string, string> = {
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
}

const icon = (name: string, size: number, color: string): string =>
  `<svg class="r-icon" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`

export function pageVars(state: ResumeState): { css: string; pt: number; pb: number; sp: number } {
  const t = state.style.density / 100
  const fs = +(12 + t * 2.5).toFixed(2)
  const sp = +(0.62 + t * 0.85).toFixed(3)
  const lh = +(1.42 + t * 0.22).toFixed(3)
  const pt = Math.round(30 + t * 26)
  const px = Math.round(40 + t * 14)
  const hex = state.style.accent || '#c2512e'
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const fontCn = cleanFontStack(state.style.fontCn, state.style.template === 'editorial' ? SERIF_FONT_CN : DEFAULT_FONT_CN)
  const fontEn = cleanFontStack(state.style.fontEn, DEFAULT_FONT_EN)
  // 通用族必须放最后，否则会先匹配到 sans-serif，后面的中文字体永远不生效
  const genericRe = /(^|,)\s*(monospace|sans-serif|serif|cursive|fantasy|system-ui)\s*(?=,|$)/gi
  const stripGeneric = (value: string) => value.replace(genericRe, '').replace(/,+/g, ',').replace(/^,|,$/g, '').trim()
  const fontStack = [stripGeneric(fontEn), stripGeneric(fontCn), fontEn.match(/(^|,)\s*(monospace|sans-serif|serif|cursive|fantasy|system-ui)\s*(?=,|$)/i)?.[2] ?? 'sans-serif']
    .filter(Boolean).join(',')
  const css = `--accent:${hex};--accent-soft:rgba(${r},${g},${b},.11);--accent-hair:rgba(${r},${g},${b},.18);--accent-line:rgba(${r},${g},${b},.38);--on-accent:${lum > 0.68 ? '#1f1b18' : '#fff'};--ff:${esc(fontStack)};--fs:${fs}px;--sp:${sp};--lh:${lh};--pt:${pt}px;--pb:${pt}px;--px:${px}px`
  return { css, pt, pb: pt, sp }
}

function bullets(value: unknown, sp: number): string {
  const lines = String(value || '').split('\n').map((s) => s.trim().replace(/^[-•·]\s+/, '')).filter(Boolean)
  return lines.length
    ? `<ul class="r-list">${lines.map((line) => `<li>${rich(line)}</li>`).join('')}</ul>`
    : ''
}

function chips(value: unknown): string {
  return splitList(value).map((tag) => `<span class="r-chip"><span class="r-chip-t">${esc(tag)}</span></span>`).join('')
}

/** 技能用纯文本展示，项间以 · 分隔；斜杠留给技能项内部（如 JavaScript / TypeScript） */
function skillText(value: unknown): string {
  return esc(splitList(value).join(' · '))
}

function headHTML(state: ResumeState): string {
  const profile = state.profile
  const contacts: [string, string][] = [
    ['mail', profile.email], ['phone', profile.phone], ['pin', profile.location], ['link', profile.website],
  ].filter((entry) => entry[1]) as [string, string][]
  const avatar = profile.showAvatar && profile.avatar && /^data:image\//i.test(profile.avatar)
    ? `<div class="r-avatar" style="background-image:url('${esc(profile.avatar)}')"></div>`
    : ''
  const iconSize = +((12 + (state.style.density / 100) * 2.5) * 0.945).toFixed(2)
  const hex = state.style.accent
  const lum = (0.299 * parseInt(hex.slice(1, 3), 16) + 0.587 * parseInt(hex.slice(3, 5), 16) + 0.114 * parseInt(hex.slice(5, 7), 16)) / 255
  const iconColor = state.style.template === 'banner' ? (lum > 0.68 ? '#1f1b18' : '#ffffff') : hex
  return `<header class="r-head head-${effectiveAlign(state.style)}">${avatar}<div class="r-id"><h1 class="r-name">${esc(profile.name) || '你的姓名'}</h1>${
    profile.title ? `<div class="r-job">${esc(profile.title)}</div>` : ''
  }${
    contacts.length ? `<div class="r-contact">${contacts.map(([name, value]) => `<span class="r-c">${icon(name, iconSize, iconColor)}<span>${esc(value)}</span></span>`).join('')}</div>` : ''
  }</div></header>`
}

function row(t1: string, t2: string, date: string): string {
  return `<div class="r-row"><div class="r-main"><span class="r-t1">${esc(t1)}</span>${t2 ? `<span class="r-t2">${esc(t2)}</span>` : ''}</div>${date ? `<div class="r-date">${esc(date)}</div>` : ''}</div>`
}

function placeAndDate(location: string, period: string): string {
  return [location, period].filter(Boolean).map((value) => esc(value)).join(' · ')
}

function itemHTML(state: ResumeState, sec: SectionId, item: Record<string, string>, first: boolean, last: boolean): string {
  const cls = `r-item${first ? ' first' : ''}${last ? ' last' : ''}`
  const sp = +(0.62 + (state.style.density / 100) * 0.85).toFixed(3)
  switch (sec) {
    case 'summary':
      return `<article class="${cls} r-summary" data-t="summary">${rich(state.summary.trim())}</article>`
    case 'work':
      return `<article class="${cls}" data-t="work">${row(item.company, item.role, placeAndDate(item.location, item.period))}${bullets(item.desc, sp)}</article>`
    case 'projects': {
      const tags = chips(item.tech)
      const meta = tags || item.link
        ? `<div class="r-sub r-meta">${tags}${item.link ? `<span class="r-link">${esc(item.link)}</span>` : ''}</div>`
        : ''
      return `<article class="${cls}" data-t="projects">${row(item.name, item.role, item.period)}${meta}${bullets(item.desc, sp)}</article>`
    }
    case 'education':
      return `<article class="${cls}" data-t="education">${row(item.school, item.degree, placeAndDate(item.location, item.period))}${bullets(item.desc, sp)}</article>`
    case 'awards':
      return `<article class="${cls}" data-t="awards">${row(item.name, item.issuer, item.period)}</article>`
    case 'skills':
      return `<article class="${cls}" data-t="skills"><div class="r-skill"><span class="r-label">${esc(item.label)}</span><span class="r-skill-text">${skillText(item.content)}</span></div></article>`
  }
}

/** 测量每个原子块高度 → 按 A4 容量装箱；板块跨页时在新页重复标题 */
function buildAtoms(state: ResumeState): Atom[] {
  const atoms: Atom[] = [{ kind: 'head', html: headHTML(state) }]
  for (const section of state.sections) {
    if (!section.visible) continue
    const items = section.id === 'summary'
      ? (state.summary.trim() ? [{} as Record<string, string>] : [])
      : state.items[section.id]
    if (!items.length) continue
    atoms.push({ kind: 'title', html: `<div class="r-sec"><span>${esc(section.title)}</span></div>` })
    items.forEach((item, index) => {
      atoms.push({
        kind: 'item',
        last: index === items.length - 1,
        html: itemHTML(state, section.id, item as Record<string, string>, index === 0, index === items.length - 1),
      })
    })
  }
  return atoms
}

/** 连续长图：不分页、无页码、无重复板块标题 */
export function continuousHtml(state: ResumeState): string {
  const { css } = pageVars(state)
  const atoms = buildAtoms(state)
  return `<section class="page continuous tpl-${state.style.template}" style="${css}"><div class="page-inner">${atoms.map((atom) => atom.html).join('')}</div></section>`
}

export function paginate(state: ResumeState, measureHost: HTMLElement): Layout {
  const { css, pt, pb, sp } = pageVars(state)
  const atoms = buildAtoms(state)

  measureHost.className = `page measure tpl-${state.style.template}`
  measureHost.setAttribute('style', css)
  measureHost.innerHTML = `<div class="page-inner">${atoms.map((a) => a.html).join('')}</div>`
  const children = measureHost.querySelector('.page-inner')?.children ?? []
  atoms.forEach((atom, index) => {
    const node = children[index] as HTMLElement | undefined
    if (!node) return
    const computed = getComputedStyle(node)
    atom.height = node.getBoundingClientRect().height
      + (parseFloat(computed.marginTop) || 0)
      + (parseFloat(computed.marginBottom) || 0)
  })
  measureHost.innerHTML = ''

  const avail = PAGE_H - pt - pb
  const trail = 18 * sp
  const pages: Atom[][] = [[atoms[0]]]
  let used = atoms[0].height ?? 0
  let title: Atom | null = null
  let titlePlaced = false

  for (let index = 1; index < atoms.length; index++) {
    const atom = atoms[index]
    if (atom.kind === 'title') {
      title = atom
      titlePlaced = false
      continue
    }
    if (!title) continue
    const need = (atom.height ?? 0) + (titlePlaced ? 0 : (title.height ?? 0)) - (atom.last ? trail : 0)
    if (used + need > avail && used > 0) {
      pages.push([])
      used = 0
      titlePlaced = false
    }
    const current = pages[pages.length - 1]
    if (!titlePlaced) {
      current.push(title)
      used += title.height ?? 0
      titlePlaced = true
    }
    current.push(atom)
    used += atom.height ?? 0
  }

  return { pages, css, tpl: state.style.template, count: pages.length }
}

export function pagesHTML(layout: Layout): string {
  return layout.pages.map((page, index) => `<section class="page tpl-${layout.tpl}" style="${layout.css}"><div class="page-inner">${page.map((atom) => atom.html).join('')}</div><div class="r-page-no">Page ${index + 1} of ${layout.pages.length}</div></section>`).join('')
}

export function slotHTML(layout: Layout): string {
  return layout.pages.map((page, index) => `<div class="slot">${pagesHTML({ ...layout, pages: [page] }).replace('Page 1 of 1', `Page ${index + 1} of ${layout.pages.length}`)}<div class="page-label">${index + 1} / ${layout.pages.length}</div></div>`).join('')
}
