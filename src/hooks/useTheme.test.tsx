import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { loadThemePreference, saveThemePreference, THEME_KEY } from '../storage/storage'
import { applyTheme } from './useTheme'

const themeButton = () => screen.getByRole('button', { name: /^화면 테마:/ })

describe('화면 테마 전환', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })
  afterEach(() => vi.unstubAllGlobals())

  it('처음에는 기기 설정을 따르고, 누를 때마다 라이트 → 다크 → 기기 설정 순으로 바뀌며 저장된다', () => {
    render(<App />)
    expect(themeButton()).toHaveAccessibleName('화면 테마: 기기 설정. 누르면 라이트(으)로 바꿔요')
    expect(document.documentElement.dataset.theme).toBe('light')

    fireEvent.click(themeButton())
    expect(themeButton()).toHaveAccessibleName(/^화면 테마: 라이트/)
    expect(localStorage.getItem(THEME_KEY)).toBe('light')

    fireEvent.click(themeButton())
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    fireEvent.click(themeButton())
    expect(themeButton()).toHaveAccessibleName(/^화면 테마: 기기 설정/)
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('저장된 선택은 다시 열어도 유지된다', () => {
    saveThemePreference('dark')
    render(<App />)
    expect(themeButton()).toHaveAccessibleName(/^화면 테마: 다크/)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('기기 설정을 따를 때는 기기의 다크 모드 여부를 적용한다', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('dark'),
      addEventListener() {},
      removeEventListener() {},
    }))
    expect(applyTheme('system')).toBe('dark')
    expect(applyTheme('light')).toBe('light')
  })

  it('저장값이 이상하면 기기 설정으로 본다', () => {
    localStorage.setItem(THEME_KEY, 'purple')
    expect(loadThemePreference()).toBe('system')
  })
})
