import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// iOS 15 Safari has no form.requestSubmit(), which the sheet Save buttons rely on.
// Clicking a temporary submit button runs the same validation and submit event.
HTMLFormElement.prototype.requestSubmit ??= function (this: HTMLFormElement) {
  const button = document.createElement('button')
  button.type = 'submit'
  button.hidden = true
  this.appendChild(button)
  button.click()
  button.remove()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
