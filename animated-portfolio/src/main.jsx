import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Every word is set in this font, so the page waits for it instead of being laid out twice.
// On a slow connection it starts after a second, and the font follows.
const font = document.fonts.load('1rem "Portfolio Sans"')
const patience = new Promise((resolve) => { setTimeout(resolve, 1000) })

Promise.race([font, patience]).catch(() => {}).then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
