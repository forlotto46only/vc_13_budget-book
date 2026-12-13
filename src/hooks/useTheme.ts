import { useCallback, useEffect, useState } from 'react'
import { loadThemePreference, saveThemePreference, type ThemePreference } from '../storage/storage'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

/** 설정값을 실제 테마(라이트/다크)로 바꿔 <html data-theme>에 적용한다. */
export function applyTheme(pref: ThemePreference): 'light' | 'dark' {
  const resolved = pref === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : pref
  document.documentElement.dataset.theme = resolved
  return resolved
}

const NEXT: Record<ThemePreference, ThemePreference> = { system: 'light', light: 'dark', dark: 'system' }

/** 테마 설정(기기 설정 → 라이트 → 다크 순으로 바뀜). 선택은 저장돼 새로고침 후에도 유지된다. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePreference>(loadThemePreference)

  useEffect(() => {
    applyTheme(pref)
    if (pref !== 'system' || typeof window.matchMedia !== 'function') return
    // 기기 설정을 따를 때는 기기에서 다크 모드를 바꾸면 바로 따라간다.
    const mq = window.matchMedia(DARK_QUERY)
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [pref])

  const cycle = useCallback(() => {
    setPref((p) => {
      const next = NEXT[p]
      saveThemePreference(next)
      return next
    })
  }, [])

  return { pref, next: NEXT[pref], cycle }
}
