import React from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import ParticleBackground from './components/ParticleBackground'
import ProtectedRoute from './components/ProtectedRoute'

import LandingPage from './pages/LandingPage'
import AssistantPage from './pages/AssistantPage'
import WorkspacePage from './pages/WorkspacePage'
import QuantumMLPage from './pages/QuantumMLPage'
import OptimizationPage from './pages/OptimizationPage'
import MolecularPage from './pages/MolecularPage'
import DashboardPage from './pages/DashboardPage'
import AuthPage from './pages/AuthPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="relative min-h-screen bg-[#0a0a0f] text-[#f4f4f8]">
          <ParticleBackground />
          <Navbar />
          <main className="relative z-10">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/workspace" element={<WorkspacePage />} />
              <Route path="/qml" element={<QuantumMLPage />} />
              <Route path="/optimization" element={<OptimizationPage />} />
              <Route path="/vqe" element={<MolecularPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/auth" element={<AuthPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
