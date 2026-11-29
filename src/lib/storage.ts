import type { ResumeState } from '../types/resume'
import { normalize } from './validate'

const KEY = 'resume-studio:v1'
const UIKEY = 'resume-studio:ui'
const PAGEKEY = 'resume-studio:pages'

export function loadState(): ResumeState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    return normalize(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveState(state: ResumeState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch (error) {
    console.warn('保存失败', error)
  }
}

export function loadView(): 'edit' | 'preview' | 'split' | null {
  try {
    const raw = localStorage.getItem(UIKEY)
    if (!raw) return null
    const view = (JSON.parse(raw) as { view?: string }).view
    return view === 'edit' || view === 'preview' || view === 'split' ? view : null
  } catch {
    return null
  }
}

export function saveView(view: 'edit' | 'preview' | 'split') {
  try {
    localStorage.setItem(UIKEY, JSON.stringify({ view }))
  } catch {
    /* 忽略隐私模式下的存储失败 */
  }
}

export type PageMode = 'single' | 'dual'

export function loadPageMode(): PageMode {
  try {
    return localStorage.getItem(PAGEKEY) === 'dual' ? 'dual' : 'single'
  } catch {
    return 'single'
  }
}

export function savePageMode(mode: PageMode) {
  try {
    localStorage.setItem(PAGEKEY, mode)
  } catch {
    /* 忽略隐私模式下的存储失败 */
  }
}
