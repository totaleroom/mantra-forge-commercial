import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import ErrorBoundary from './ErrorBoundary'
import { initClientLogger } from './lib/clientLogger.js'
import { appendClientLog } from './lib/clientLogBuffer.js'
import { GenerationProvider } from './context/GenerationContext'

initClientLogger()
appendClientLog('info', 'App mounted')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <GenerationProvider>
        <App />
      </GenerationProvider>
    </ErrorBoundary>
  </StrictMode>,
)
