import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './index.css'
import App from './App.tsx'
import { applyTheme } from './hooks/useTheme'
import { loadThemePreference } from './storage/storage'

// 첫 화면이 그려지기 전에 테마를 적용해 깜빡임을 막는다.
applyTheme(loadThemePreference())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
