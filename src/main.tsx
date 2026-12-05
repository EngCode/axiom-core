import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { getCurrentWindow } from '@tauri-apps/api/window'

import App from './App'
import { MaterialLighting } from './components/material-lighting'
import { WindowTitleBar } from './components/window-title-bar'
import { isTauri } from './lib/tauri'
import { QuickCaptureApp } from './pages/quick-capture'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource/poppins/400-italic.css'
import './index.css'

/**
 * The same bundle powers two windows: the main app and the quick-capture panel.
 * In the desktop app the Tauri window label decides; in a browser `?capture=1`
 * is used for development.
 */
function isCaptureWindow(): boolean {
  if (isTauri()) {
    try {
      return getCurrentWindow().label === 'capture'
    } catch {
      return false
    }
  }
  return new URLSearchParams(window.location.search).has('capture')
}

const container = document.getElementById('root')
if (!container) throw new Error('Root element #root was not found')
const capture = isCaptureWindow()
const windowsMain = !capture && isTauri() && /Windows/i.test(navigator.userAgent)
  ? getCurrentWindow()
  : null

createRoot(container).render(
  <StrictMode>
    <MaterialLighting />
    {capture ? <QuickCaptureApp /> : windowsMain ? (
      <div className="flex h-full min-h-0 flex-col">
        <WindowTitleBar appWindow={windowsMain} />
        <div className="min-h-0 flex-1"><App /></div>
      </div>
    ) : <App />}
  </StrictMode>,
)
