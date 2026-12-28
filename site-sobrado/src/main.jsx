import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// weak machine (same test as LEVE in Palco.jsx): the glass turns opaque, see .leve in styles.css
document.documentElement.classList.toggle('leve', matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4)

createRoot(document.getElementById('root')).render(<App />)
