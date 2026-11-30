import type { CSSProperties } from 'react'
import { AlignCenter, AlignLeft, AlignRight, Check } from 'lucide-react'
import { ACCENTS, TEMPLATES, FONT_CN, FONT_EN, effectiveAlign, findFontPreset, fontPrimaryName, type HeaderAlign, type StyleConfig, type TemplateId } from '../types/resume'

const lines = (x: number, y: number, width: number, count: number, gap = 4) =>
  Array.from({ length: count }, (_, index) => `<rect x="${x}" y="${y + index * gap}" width="${index === count - 1 ? width * 0.6 : width}" height="1.5" rx=".75" fill="#d6d3d1"/>`).join('')

const THUMBS: Record<TemplateId, string> = {
  minimal: `<rect x="6" y="8" width="22" height="4" rx="1" fill="#292524"/><rect x="6" y="15" width="14" height="2" rx="1" class="a"/><rect x="6" y="20" width="30" height="1.5" rx=".75" fill="#d6d3d1"/><rect x="44" y="7" width="10" height="10" rx="2.5" fill="#e7e5e4"/>
    <rect x="6" y="30" width="48" height=".8" fill="#d6d3d1"/><rect x="6" y="29.5" width="9" height="1.8" class="a"/>${lines(6, 35, 48, 3)}
    <rect x="6" y="52" width="48" height=".8" fill="#d6d3d1"/><rect x="6" y="51.5" width="9" height="1.8" class="a"/>${lines(6, 57, 48, 4)}`,
  editorial: `<circle cx="30" cy="11" r="5" fill="#e7e5e4"/><rect x="19" y="19" width="22" height="3.5" rx="1" fill="#292524"/><rect x="23" y="25" width="14" height="1.8" rx=".9" class="a"/>
    <rect x="6" y="33" width="48" height="2" fill="none" stroke="#292524" stroke-width=".5"/><rect x="6" y="38" width="12" height="1.8" class="a"/>${lines(6, 43, 48, 3)}
    <rect x="6" y="57" width="48" height="2" fill="none" stroke="#292524" stroke-width=".5"/><rect x="6" y="62" width="12" height="1.8" class="a"/>${lines(6, 67, 48, 2)}`,
  banner: `<rect width="60" height="24" class="a"/><rect x="6" y="7" width="22" height="4" rx="1" fill="#fff"/><rect x="6" y="14" width="30" height="1.6" rx=".8" fill="#fff" opacity=".7"/><circle cx="48" cy="12" r="6" fill="#fff" opacity=".4"/>
    <rect x="6" y="32" width="48" height="1.6" class="a"/><rect x="6" y="36" width="2" height="4" class="a"/>${lines(6, 44, 48, 3)}
    <rect x="6" y="56" width="48" height="1.6" class="a"/><rect x="6" y="60" width="2" height="4" class="a"/>${lines(6, 68, 48, 2)}`,
  timeline: `<circle cx="11" cy="12" r="6" fill="#e7e5e4"/><rect x="22" y="8" width="22" height="4" rx="1" fill="#292524"/><rect x="22" y="15" width="14" height="2" rx="1" class="a"/>
    <rect x="6" y="28" width="48" height=".8" fill="#d6d3d1"/><circle cx="8" cy="33.5" r="1.8" fill="none" stroke-width="1" class="a" style="stroke:var(--a)"/>
    <rect x="9.5" y="38" width=".8" height="30" class="a" opacity=".4"/><circle cx="10" cy="42" r="1.4" fill="#fff" style="stroke:var(--a)" stroke-width=".9"/><circle cx="10" cy="58" r="1.4" fill="#fff" style="stroke:var(--a)" stroke-width=".9"/>
    ${lines(15, 40, 39, 3)}${lines(15, 56, 39, 3)}`,
}

const densityLabel = (value: number) => (value < 18 ? '紧凑' : value < 42 ? '偏紧凑' : value < 62 ? '标准' : value < 82 ? '偏宽松' : '宽松')

const ALIGNMENTS = [
  { id: 'left', label: '居左', icon: AlignLeft },
  { id: 'center', label: '居中', icon: AlignCenter },
  { id: 'right', label: '居右', icon: AlignRight },
] as const

interface Props {
  style: StyleConfig
  onChange: (style: StyleConfig) => void
}

export function StylePanel({ style, onChange }: Props) {
  const custom = !ACCENTS.some((accent) => accent.color.toLowerCase() === style.accent.toLowerCase())
  const patch = (value: Partial<StyleConfig>) => onChange({ ...style, ...value })

  return (
    <div className="space-y-5 p-4" style={{ '--a': style.accent } as CSSProperties}>
      <div>
        <div className="lbl">模板</div>
        <div className="grid grid-cols-4 gap-2">
          {TEMPLATES.map((template) => {
            const selected = style.template === template.id
            return (
              <button key={template.id} data-tpl={template.id} className="group text-center" onClick={() => patch({ template: template.id })}>
                <div className={`thumb overflow-hidden rounded-lg bg-white ring-1 transition ${selected ? 'ring-2 ring-stone-900' : 'ring-stone-200 group-hover:ring-stone-400'}`}>
                  <svg viewBox="0 0 60 80" className="block w-full" dangerouslySetInnerHTML={{ __html: THUMBS[template.id] }} />
                </div>
                <span className={`mt-1.5 block text-xs ${selected ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>{template.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <div className="lbl">顶部对齐</div>
        <div className="flex rounded-xl bg-stone-100 p-1">
          {ALIGNMENTS.map(({ id, label, icon: Icon }) => {
            const selected = effectiveAlign(style) === id
            return (
              <button
                key={id}
                data-align={id}
                title={`顶部${label}`}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${selected ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-900'}`}
                onClick={() => patch({ align: id })}
              >
                <Icon className="size-3.5" />{label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <div className="lbl">字体</div>
        <div className="grid grid-cols-2 gap-2">
          {([
            { key: 'fontCn', label: '中文字体', presets: FONT_CN },
            { key: 'fontEn', label: '英文字体', presets: FONT_EN },
          ] as const).map(({ key, label, presets }) => {
            const current = style[key] ?? ''
            const matched = findFontPreset(current, presets)
            return (
              <div key={key}>
                <div className="mb-1 text-[10px] text-stone-400">{label}</div>
                <select
                  className="inp !px-2 !py-1.5 !text-xs"
                  data-font={key}
                  value={matched ? matched.stack : '__custom__'}
                  onChange={(event) => {
                    const value = event.target.value
                    // 切到自定义时保留当前字体栈，方便在下方输入框里继续改
                    patch({ [key]: value === '__custom__' ? current : value } as Partial<StyleConfig>)
                  }}
                >
                  {presets.map((preset) => (
                    <option key={preset.name} value={preset.stack}>{preset.name}</option>
                  ))}
                  <option value="__custom__">{current ? `自定义 · ${fontPrimaryName(current)}` : '自定义…'}</option>
                </select>
                {!matched && (
                  <input
                    className="inp mt-1 !px-2 !py-1.5 !text-xs"
                    data-font-input={key}
                    value={current}
                    placeholder="输入字体名，如 MiSans"
                    onChange={(event) => patch({ [key]: event.target.value } as Partial<StyleConfig>)}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div>
        <div className="lbl">强调色</div>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENTS.map((accent) => {
            const selected = style.accent.toLowerCase() === accent.color.toLowerCase()
            return (
              <button
                key={accent.color}
                data-accent={accent.color}
                title={accent.name}
                className={`grid size-7 place-items-center rounded-full text-white ring-offset-2 transition hover:scale-110 ${selected ? 'ring-2 ring-stone-900' : ''}`}
                style={{ background: accent.color }}
                onClick={() => patch({ accent: accent.color })}
              >
                {selected && <Check className="size-3.5" strokeWidth={3} />}
              </button>
            )
          })}
          <label
            title="自定义颜色"
            className={`relative grid size-7 cursor-pointer place-items-center rounded-full ring-offset-2 transition hover:scale-110 ${custom ? 'ring-2 ring-stone-900' : ''}`}
            style={{ background: 'conic-gradient(#e0693f,#d9a21b,#6b9a3a,#2f9a8f,#8a5bd6,#d1476b,#e0693f)' }}
          >
            <input
              type="color"
              value={style.accent}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              onChange={(event) => patch({ accent: event.target.value })}
            />
          </label>
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="lbl !mb-0">排版密度</span>
          <span className="text-xs font-medium text-stone-700">{densityLabel(style.density)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={style.density}
          className="w-full cursor-pointer accent-[var(--a)]"
          onChange={(event) => patch({ density: Number(event.target.value) })}
        />
        <div className="mt-1 flex justify-between text-[10px] text-stone-400"><span>紧凑</span><span>宽松</span></div>
      </div>
    </div>
  )
}
