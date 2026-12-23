import './vkBridge'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LegalDocumentPage, legalDocFromPath } from './pages/LegalDocumentPage'
import './styles/lotos-theme.css'
import './styles/modal-overlay.css'

const legalDoc = legalDocFromPath(window.location.pathname)
if (legalDoc) {
  document.getElementById('lotos-boot')?.remove()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {legalDoc ? <LegalDocumentPage doc={legalDoc} /> : <App />}
  </StrictMode>,
)
