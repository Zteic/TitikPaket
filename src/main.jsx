import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import PackagesProvider from './context/PackagesProvider.jsx'
import ToastProvider from './context/ToastProvider.jsx'
import { applyDisplaySettings, loadSettings } from './lib/storage'

applyDisplaySettings(loadSettings())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <PackagesProvider>
        <App />
      </PackagesProvider>
    </ToastProvider>
  </StrictMode>,
)
