import { describe, expect, it } from 'vitest'
import sample from '../../samples/sample-data.json'
import { createEmptyData } from './defaults'
import {
  BACKUP_KEY,
  DATA_KEY,
  backupFileName,
  exportJSON,
  importJSON,
  loadAutoBackup,
  loadData,
  previewImport,
  resetData,
  saveData,
} from './storage'
import { SCHEMA_VERSION } from './types'
import { validateData } from './validate'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

describe('storage', () => {
  it('처음 실행하면 기본 카테고리가 담긴 데이터를 돌려준다', () => {
    const data = loadData()
    expect(data.schemaVersion).toBe(SCHEMA_VERSION)
    expect(data.categories.some((c) => c.name === '식비' && c.type === 'expense')).toBe(true)
    expect(data.transactions).toEqual([])
  })

  it('저장한 데이터를 그대로 다시 읽는다', () => {
    const data = clone(sample) as ReturnType<typeof loadData>
    saveData(data)
    const { exportedAt: _e, ...expected } = data
    void _e
    expect(loadData()).toEqual(expected)
  })

  it('백업 → 전체 삭제 → 복원 후 데이터가 같다', () => {
    saveData(clone(sample) as ReturnType<typeof loadData>)
    const backup = exportJSON(loadData())
    localStorage.clear()
    expect(importJSON(backup).ok).toBe(true)
    expect(loadData().transactions).toEqual(sample.transactions)
  })

  it('복원 전에 기존 데이터를 백업 키에 남긴다', () => {
    saveData(createEmptyData('2026-01-01T00:00:00.000Z'))
    const before = localStorage.getItem(DATA_KEY)
    importJSON(JSON.stringify(sample))
    expect(localStorage.getItem(BACKUP_KEY)).toBe(before)
  })

  it('잘못된 파일이면 기존 데이터를 건드리지 않는다', () => {
    saveData(createEmptyData())
    const before = localStorage.getItem(DATA_KEY)
    const result = importJSON('{"app":"other"}')
    expect(result.ok).toBe(false)
    expect(localStorage.getItem(DATA_KEY)).toBe(before)
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull()
  })

  it('백업 → 전체 삭제(resetData) → 복원 후 데이터가 완전히 같다', () => {
    saveData(clone(sample) as ReturnType<typeof loadData>)
    const before = loadData()
    const backup = exportJSON(before)
    resetData()
    expect(loadData().transactions).toEqual([])
    expect(importJSON(backup).ok).toBe(true)
    expect(loadData()).toEqual(before)
  })

  it('previewImport는 검증만 하고 저장하지 않는다', () => {
    saveData(createEmptyData())
    const before = localStorage.getItem(DATA_KEY)
    expect(previewImport(JSON.stringify(sample)).ok).toBe(true)
    expect(localStorage.getItem(DATA_KEY)).toBe(before)
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull()
  })

  it('전체 삭제 전에 기존 데이터를 자동 백업본으로 남기고 기본 카테고리로 돌아간다', () => {
    saveData(clone(sample) as ReturnType<typeof loadData>)
    const fresh = resetData('2026-12-13T00:00:00.000Z')
    expect(fresh.transactions).toEqual([])
    expect(fresh.categories.some((c) => c.name === '식비')).toBe(true)
    expect(loadAutoBackup()?.transactions).toEqual(sample.transactions)
  })

  it('자동 백업본이 없거나 깨져 있으면 null', () => {
    expect(loadAutoBackup()).toBeNull()
    localStorage.setItem(BACKUP_KEY, '{broken')
    expect(loadAutoBackup()).toBeNull()
  })

  it('백업 파일 이름 형식', () => {
    expect(backupFileName(new Date(2026, 11, 13, 9, 5, 7))).toBe('budget-book-backup-20261213-090507.json')
  })
})

describe('validateData', () => {
  it('샘플 데이터는 통과한다', () => {
    expect(validateData(sample).ok).toBe(true)
  })

  it.each([
    ['JSON이 아님', 'not json', '올바른 JSON 파일이 아닙니다.'],
    ['다른 앱 파일', { app: 'x' }, '가계부 백업 파일이 아닙니다.'],
    ['더 새로운 버전', { ...sample, schemaVersion: SCHEMA_VERSION + 1 }, '더 새로운 버전'],
  ])('%s → 거부', (_name, input, message) => {
    const r = validateData(input)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join()).toContain(message)
  })

  it('소수점 금액을 거부한다', () => {
    const bad = clone(sample)
    bad.transactions[0].amount = 1000.5
    const r = validateData(bad)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toContain('정수')
  })

  it('없는 카테고리를 참조하면 거부한다', () => {
    const bad = clone(sample)
    bad.transactions[0].categoryId = 'cat_none'
    expect(validateData(bad).ok).toBe(false)
  })

  it('거래 유형과 카테고리 유형이 다르면 거부한다', () => {
    const bad = clone(sample)
    bad.transactions[1].categoryId = 'cat_salary'
    expect(validateData(bad).ok).toBe(false)
  })

  it('중복 ID를 거부한다', () => {
    const bad = clone(sample)
    bad.transactions[1].id = bad.transactions[0].id
    expect(validateData(bad).ok).toBe(false)
  })
})
