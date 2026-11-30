import {
  SECTION_IDS, DEF_TITLE, SCHEMA, ITEM_KEYS, TEMPLATES, uid,
  cleanFontStack, DEFAULT_FONT_CN, DEFAULT_FONT_EN, SERIF_FONT_CN,
  type ResumeState, type SectionId, type ItemSectionId, type AnyItem, type Items,
} from '../types/resume'
import { blankState, sampleState } from '../data/sample'

const text = (value: unknown): string => (value === undefined || value === null ? '' : String(value))

/** 旧版默认中文字体栈，加载本地数据时迁移到当前默认（苹方 / 雅黑） */
const LEGACY_DEFAULT_FONT_CN = [
  'Noto Sans SC,Source Han Sans SC',
  'Noto Sans SC,PingFang SC,Microsoft YaHei,Hiragino Sans GB,sans-serif',
]

function normalizeSections(raw: unknown): ResumeState['sections'] {
  const result: ResumeState['sections'] = []
  const seen = new Set<SectionId>()
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue
      const item = entry as Record<string, unknown>
      const id = item.id as SectionId
      if (!SECTION_IDS.includes(id) || seen.has(id)) continue
      seen.add(id)
      result.push({ id, title: text(item.title) || DEF_TITLE[id], visible: item.visible !== false })
    }
  }
  for (const id of SECTION_IDS) {
    if (!seen.has(id)) result.push({ id, title: DEF_TITLE[id], visible: true })
  }
  return result
}

/** 把旧版 ResumeData（basics / sectionOrder / bullets）映射到当前结构 */
function migrateLegacy(src: Record<string, unknown>): Record<string, unknown> {
  const basics = (src.basics && typeof src.basics === 'object' ? src.basics : {}) as Record<string, unknown>
  const items: Record<string, unknown[]> = {
    work: [], projects: [], education: [], awards: [], skills: [],
  }
  const work = Array.isArray(src.work) ? src.work : []
  items.work = work.map((raw) => {
    const it = raw as Record<string, unknown>
    const bullets = Array.isArray(it.bullets) ? it.bullets.map((b) => text(b)) : []
    const summary = text(it.summary)
    return {
      company: text(it.company), role: text(it.role), period: text(it.date), location: text(it.location),
      desc: [summary, ...bullets].filter(Boolean).join('\n'),
    }
  })
  const projects = Array.isArray(src.projects) ? src.projects : []
  items.projects = projects.map((raw) => {
    const it = raw as Record<string, unknown>
    const lines = [
      text(it.description) && `**项目描述：** ${text(it.description)}`,
      text(it.responsibilities) && `**职责：** ${text(it.responsibilities)}`,
      text(it.highlights) && `${text(it.highlightLabel) || '技术亮点'}：${text(it.highlights)}`,
    ].filter(Boolean)
    return {
      name: text(it.name), role: '', period: text(it.date), link: '', tech: text(it.techStack), desc: lines.join('\n'),
    }
  })
  const education = Array.isArray(src.education) ? src.education : []
  items.education = education.map((raw) => {
    const it = raw as Record<string, unknown>
    return { school: text(it.school), degree: text(it.degree), period: text(it.date), location: text(it.location), desc: '' }
  })
  const awards = Array.isArray(src.awards) ? src.awards : []
  items.awards = awards.map((raw) => {
    const it = raw as Record<string, unknown>
    return { name: text(it.name), period: text(it.date), issuer: '' }
  })
  const skills = Array.isArray(src.skills) ? src.skills : []
  items.skills = skills.map((raw) => {
    const it = raw as Record<string, unknown>
    return { label: text(it.category), content: text(it.content) }
  })
  const order = Array.isArray(src.sectionOrder) ? src.sectionOrder : []
  return {
    profile: {
      name: text(basics.name), title: text(basics.title), email: text(basics.email), phone: text(basics.phone),
      location: text(basics.location), website: text(basics.website), avatar: '', showAvatar: false,
    },
    summary: '',
    sections: [{ id: 'summary', title: '个人简介', visible: true }, ...order],
    items,
  }
}

/** 宽松校验并补全字段：接受 demo 结构、导出包装与旧版结构 */
export function normalize(src: unknown): ResumeState {
  const raw = (src && typeof src === 'object' ? src : {}) as Record<string, unknown>
  let source = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, unknown>
  if ('basics' in source || 'sectionOrder' in source) source = migrateLegacy(source)

  const out = blankState()
  if (source.profile && typeof source.profile === 'object') {
    const p = source.profile as Record<string, unknown>
    for (const key of ['name', 'title', 'email', 'phone', 'location', 'website'] as const) {
      out.profile[key] = text(p[key])
    }
    const avatar = text(p.avatar)
    if (/^data:image\/(png|jpeg|webp);base64,/i.test(avatar)) out.profile.avatar = avatar
    out.profile.showAvatar = !!p.showAvatar && !!out.profile.avatar
  }
  out.summary = text(source.summary)
  out.sections = normalizeSections(source.sections)

  const rawItems = (source.items && typeof source.items === 'object' ? source.items : {}) as Record<string, unknown>
  for (const key of ITEM_KEYS) {
    const arr = Array.isArray(rawItems[key]) ? rawItems[key] : []
    const fields = SCHEMA[key].fields.map((f) => f.key)
    const mapped = arr.filter((item) => item && typeof item === 'object').map((item) => {
      const obj = item as Record<string, unknown>
      const built: Record<string, string> = { id: text(obj.id) || uid() }
      for (const field of fields) built[field] = text(obj[field])
      return built as AnyItem
    })
    ;(out.items as unknown as Record<string, AnyItem[]>)[key] = mapped
  }

  if (source.style && typeof source.style === 'object') {
    const style = source.style as Record<string, unknown>
    if (TEMPLATES.some((t) => t.id === style.template)) out.style.template = style.template as ResumeState['style']['template']
    if (/^#[0-9a-f]{6}$/i.test(text(style.accent))) out.style.accent = text(style.accent).toLowerCase()
    if (style.align === 'left' || style.align === 'center' || style.align === 'right') out.style.align = style.align
    if (typeof style.density === 'number' && Number.isFinite(style.density)) {
      out.style.density = Math.max(0, Math.min(100, Math.round(style.density)))
    }
    const fontCn = cleanFontStack(style.fontCn, out.style.template === 'editorial' ? SERIF_FONT_CN : DEFAULT_FONT_CN)
    out.style.fontCn = LEGACY_DEFAULT_FONT_CN.includes(fontCn) ? DEFAULT_FONT_CN : fontCn
    out.style.fontEn = cleanFontStack(style.fontEn, DEFAULT_FONT_EN)
  }
  return out
}

export function parseResumeJson(json: string): ResumeState {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('不是有效的 JSON 文件')
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('文件内容不是简历数据')
  return normalize(parsed)
}

export function sampleJson(): string {
  return JSON.stringify({
    app: 'resume-studio', version: 1, exportedAt: new Date().toISOString(), data: sampleState(),
  }, null, 2)
}
