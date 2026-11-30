import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { EraProvider } from './lib/era'
import Home from './Home'
import Ligatures from './Ligatures'
import Mensuration from './Mensuration'
import Perfection from './Perfection'
import Coloration from './Coloration'
import Proportions from './Proportions'
import Guide from './Guide'
import Sources from './Sources'

export default function App() {
  return (
    <EraProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ligatures" element={<Ligatures />} />
          <Route path="/mensuration" element={<Mensuration />} />
          <Route path="/perfection" element={<Perfection />} />
          <Route path="/coloration" element={<Coloration />} />
          <Route path="/proportions" element={<Proportions />} />
          <Route path="/guide/:topic" element={<Guide />} />
          <Route path="/sources" element={<Sources />} />
          {/* old paths */}
          <Route path="/ligatura" element={<Navigate to="/ligatures" replace />} />
          <Route path="/mensura" element={<Navigate to="/perfection" replace />} />
          <Route path="/signa" element={<Navigate to="/mensuration" replace />} />
          <Route path="/colores" element={<Navigate to="/coloration" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </EraProvider>
  )
}
