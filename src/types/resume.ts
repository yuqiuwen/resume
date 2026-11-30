export type SectionId = 'summary' | 'work' | 'projects' | 'education' | 'awards' | 'skills'
export type ItemSectionId = Exclude<SectionId, 'summary'>
export type TemplateId = 'minimal' | 'editorial' | 'banner' | 'timeline'
export type HeaderAlign = 'left' | 'center' | 'right'

export type ViewMode = 'edit' | 'preview' | 'split'

export interface Profile {
  name: string
  title: string
  email: string
  phone: string
  location: string
  website: string
  avatar: string
  showAvatar: boolean
}

export interface SectionConfig {
  id: SectionId
  title: string
  visible: boolean
}

interface BaseItem {
  id: string
  [key: string]: string
}

export type WorkItem = BaseItem & { company: string; role: string; period: string; location: string; desc: string }
export type ProjectItem = BaseItem & { name: string; role: string; period: string; link: string; tech: string; desc: string }
export type EducationItem = BaseItem & { school: string; degree: string; period: string; location: string; desc: string }
export type AwardItem = BaseItem & { name: string; period: string; issuer: string }
export type SkillItem = BaseItem & { label: string; content: string }
export type AnyItem = WorkItem | ProjectItem | EducationItem | AwardItem | SkillItem

export interface Items {
  work: WorkItem[]
  projects: ProjectItem[]
  education: EducationItem[]
  awards: AwardItem[]
  skills: SkillItem[]
}

export interface StyleConfig {
  template: TemplateId
  accent: string
  density: number
  align?: HeaderAlign
  fontCn?: string
  fontEn?: string
}

export const FONT_CN = [
  { name: '苹方 / 雅黑', stack: 'PingFang SC,Microsoft YaHei,Hiragino Sans GB' },
  { name: '思源黑体', stack: 'Noto Sans SC,Source Han Sans SC' },
  { name: '思源宋体', stack: 'Noto Serif SC,Source Han Serif SC' },
  { name: '霞鹜文楷', stack: 'LXGW WenKai,Kaiti SC,KaiTi' },
] as const

export const FONT_EN = [
  { name: 'Inter', stack: 'Inter,Helvetica,Arial' },
  { name: 'IBM Plex Sans', stack: 'IBM Plex Sans,Arial' },
  { name: 'Plus Jakarta Sans', stack: 'Plus Jakarta Sans,Arial' },
  { name: 'Source Serif 4', stack: 'Source Serif 4,Georgia' },
] as const

export const DEFAULT_FONT_CN = FONT_CN[0].stack
export const SERIF_FONT_CN = FONT_CN[2].stack
export const DEFAULT_FONT_EN = FONT_EN[0].stack

/** 字体栈会写进 style 属性，先去掉可能破坏 HTML/CSS 的字符 */
export function cleanFontStack(value: unknown, fallback: string): string {
  const cleaned = String(value ?? '')
    .replace(/["'<>{}();\\:]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
  return cleaned || fallback
}

const GENERIC_FONT = /^(monospace|sans-serif|serif|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace)$/i

const fontFamilies = (value: unknown): string[] => String(value ?? '')
  .replace(/["']/g, '')
  .split(',')
  .map((part) => part.trim().replace(/\s+/g, ' '))
  .filter((part) => part && !GENERIC_FONT.test(part))

/** 忽略通用族、大小写与 fallback 差异后，找出对应的预设字体 */
export function findFontPreset(
  value: unknown,
  presets: readonly { readonly name: string; readonly stack: string }[],
): { name: string; stack: string } | undefined {
  const families = fontFamilies(value).map((family) => family.toLowerCase())
  if (!families.length) return undefined
  const exact = presets.find((preset) => fontFamilies(preset.stack).map((family) => family.toLowerCase()).join(',') === families.join(','))
  if (exact) return exact
  // 旧数据常带有不同的 fallback，只要主字体一致就回显对应预设
  return presets.find((preset) => fontFamilies(preset.stack)[0]?.toLowerCase() === families[0])
}

/** 自定义字体时展示当前主字体名，而不是只写“自定义…” */
export function fontPrimaryName(value: unknown): string {
  return fontFamilies(value)[0] ?? ''
}

export const effectiveAlign = (style: Pick<StyleConfig, 'template' | 'align'>): HeaderAlign =>
  style.align ?? (style.template === 'editorial' ? 'center' : 'left')

export interface ResumeState {
  profile: Profile
  summary: string
  sections: SectionConfig[]
  items: Items
  style: StyleConfig
}

export interface FieldDef {
  key: string
  label: string
  placeholder: string
  span?: 'area' | 'wide'
}

export interface SectionSchema {
  add: string
  primary: string
  secondary: string
  fields: FieldDef[]
}

export const SECTION_IDS: SectionId[] = ['summary', 'work', 'projects', 'education', 'awards', 'skills']

export const DEF_TITLE: Record<SectionId, string> = {
  summary: '个人简介',
  work: '工作经历',
  projects: '项目经验',
  education: '教育背景',
  awards: '奖项证书',
  skills: '掌握技能',
}

export const SCHEMA: Record<ItemSectionId, SectionSchema> = {
  work: {
    add: '添加工作经历',
    primary: 'company',
    secondary: 'role',
    fields: [
      { key: 'company', label: '公司 / 组织', placeholder: '如：澄光科技' },
      { key: 'role', label: '职位', placeholder: '如：高级产品设计师' },
      { key: 'period', label: '时间', placeholder: '2021.03 – 至今' },
      { key: 'location', label: '地点', placeholder: '上海' },
      { key: 'desc', label: '工作内容', placeholder: '每行一条要点，支持 **加粗**', span: 'area' },
    ],
  },
  projects: {
    add: '添加项目',
    primary: 'name',
    secondary: 'role',
    fields: [
      { key: 'name', label: '项目名称', placeholder: '' },
      { key: 'role', label: '角色', placeholder: '如：负责人' },
      { key: 'period', label: '时间', placeholder: '' },
      { key: 'link', label: '链接', placeholder: 'example.com' },
      { key: 'tech', label: '技术栈 / 关键词', placeholder: '用逗号分隔，如：Figma, React', span: 'wide' },
      { key: 'desc', label: '项目描述', placeholder: '每行一条要点，支持 **加粗**', span: 'area' },
    ],
  },
  education: {
    add: '添加教育经历',
    primary: 'school',
    secondary: 'degree',
    fields: [
      { key: 'school', label: '学校', placeholder: '' },
      { key: 'degree', label: '专业 / 学历', placeholder: '' },
      { key: 'period', label: '时间', placeholder: '' },
      { key: 'location', label: '城市', placeholder: '' },
      { key: 'desc', label: '补充说明', placeholder: 'GPA、荣誉、主修课程…', span: 'area' },
    ],
  },
  awards: {
    add: '添加奖项证书',
    primary: 'name',
    secondary: 'issuer',
    fields: [
      { key: 'name', label: '名称', placeholder: '' },
      { key: 'period', label: '时间', placeholder: '2023' },
      { key: 'issuer', label: '颁发机构', placeholder: '', span: 'wide' },
    ],
  },
  skills: {
    add: '添加技能分组',
    primary: 'label',
    secondary: 'content',
    fields: [
      { key: 'label', label: '分组名称', placeholder: '如：设计工具', span: 'wide' },
      { key: 'content', label: '技能项', placeholder: '用逗号分隔，如：JavaScript / TypeScript · React · Vue', span: 'wide' },
    ],
  },
}

export const ITEM_KEYS: ItemSectionId[] = ['work', 'projects', 'education', 'awards', 'skills']

export const TEMPLATES: { id: TemplateId; name: string }[] = [
  { id: 'minimal', name: '素净' },
  { id: 'editorial', name: '杂志' },
  { id: 'banner', name: '色带' },
  { id: 'timeline', name: '时间轴' },
]

export const ACCENTS: { name: string; color: string }[] = [
  { name: '赤陶', color: '#c2512e' },
  { name: '松针', color: '#2f6b57' },
  { name: '莓红', color: '#a82a5b' },
  { name: '暮紫', color: '#7255c9' },
  { name: '琥珀', color: '#b97a14' },
  { name: '黛青', color: '#1f7a80' },
  { name: '玫瑰', color: '#d1476b' },
  { name: '石墨', color: '#2a2927' },
]

export function uid(): string {
  return Math.random().toString(36).slice(2, 9)
}

export function emptyItem(sec: ItemSectionId): AnyItem {
  const item: Record<string, string> = { id: uid() }
  for (const field of SCHEMA[sec].fields) item[field.key] = ''
  return item as AnyItem
}
