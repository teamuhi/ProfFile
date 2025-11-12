import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { initializeConsoleInterceptor } from './utils/consoleInterceptor'

// Initialize global console interceptor before rendering app
initializeConsoleInterceptor()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);



