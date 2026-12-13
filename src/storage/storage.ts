/**
 * 저장소 모듈 — 화면 코드는 localStorage 대신 이 모듈만 사용한다.
 * 나중에 IndexedDB 등으로 바꿔도 이 파일만 고치면 된다.
 */
import { createEmptyData } from './defaults'
import type { BudgetBookData } from './types'
import { validateData, type ValidationResult } from './validate'

export const DATA_KEY = 'budget-book:data'
export const BACKUP_KEY = 'budget-book:backup:before-import'

export class StorageFullError extends Error {
  constructor() {
    super('브라우저 저장 공간이 부족합니다. 백업 파일을 내려받은 뒤 오래된 데이터를 정리해 주세요.')
  }
}

/** 저장된 데이터를 읽는다. 없으면 기본 카테고리가 담긴 새 데이터를 만든다. */
export function loadData(): BudgetBookData {
  const raw = localStorage.getItem(DATA_KEY)
  if (raw === null) return createEmptyData()
  const result = validateData(raw)
  if (!result.ok) {
    throw new Error(`저장된 데이터를 읽을 수 없습니다: ${result.errors.join(' / ')}`)
  }
  return result.data
}

/** 전체 문서를 한 번에 저장한다(일부만 저장되는 일이 없도록). */
export function saveData(data: BudgetBookData): void {
  const { exportedAt: _ignored, ...rest } = data
  void _ignored
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(rest))
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new StorageFullError()
    throw e
  }
}

/** 백업 파일 내용(JSON 문자열)을 만든다. */
export function exportJSON(data: BudgetBookData, now = new Date()): string {
  return JSON.stringify({ ...data, exportedAt: now.toISOString() }, null, 2)
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const d = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`
  const t = `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`
  return `budget-book-backup-${d}-${t}.json`
}

/** 지금 저장된 데이터를 자동 백업 키에 남긴다(복원·전체 삭제 직전). */
function backupCurrent(): void {
  const previous = localStorage.getItem(DATA_KEY)
  if (previous === null) return
  try {
    localStorage.setItem(BACKUP_KEY, previous)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new StorageFullError()
    throw e
  }
}

/** 백업 파일 내용을 검증만 한다(저장하지 않음). 미리보기에 쓴다. */
export function previewImport(text: string): ValidationResult {
  return validateData(text)
}

/** 검증을 통과한 데이터로 교체한다. 교체 직전 기존 데이터를 BACKUP_KEY에 남긴다. */
export function applyImport(data: BudgetBookData): void {
  backupCurrent()
  saveData(data)
}

/**
 * 백업 파일을 검증하고 반영한다.
 * 실패하면 기존 데이터를 건드리지 않는다. 성공하면 기존 데이터를 BACKUP_KEY에 남긴 뒤 덮어쓴다.
 */
export function importJSON(text: string): ValidationResult {
  const result = previewImport(text)
  if (result.ok) applyImport(result.data)
  return result
}

/** 전체 데이터를 지우고 처음 상태(기본 카테고리)로 돌아간다. 지우기 직전 데이터는 BACKUP_KEY에 남긴다. */
export function resetData(now = new Date().toISOString()): BudgetBookData {
  backupCurrent()
  const fresh = createEmptyData(now)
  saveData(fresh)
  return fresh
}

/** 자동 백업본(복원·전체 삭제 직전 데이터). 없거나 읽을 수 없으면 null. */
export function loadAutoBackup(): BudgetBookData | null {
  const raw = localStorage.getItem(BACKUP_KEY)
  if (raw === null) return null
  const result = validateData(raw)
  return result.ok ? result.data : null
}

/** 화면 테마 설정. 가계부 데이터가 아니라 이 기기의 화면 설정이라 백업·전체 삭제에 포함하지 않는다. */
export const THEME_KEY = 'budget-book:theme'
export type ThemePreference = 'system' | 'light' | 'dark'

export function loadThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

/** 저장에 실패해도(사생활 보호 모드 등) 화면 전환은 그대로 되도록 오류를 삼킨다. */
export function saveThemePreference(pref: ThemePreference): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, pref)
  } catch {
    // 무시: 다음 방문 때 기기 설정으로 돌아갈 뿐이다.
  }
}
