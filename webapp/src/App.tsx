import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { HeaderActionsProvider } from './contexts/HeaderActionsContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Transactions from './pages/Transactions'
import Goals from './pages/Goals'
import CashFlow from './pages/CashFlow'

function App() {
  return (
    <HeaderActionsProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/cashflow" element={<CashFlow />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </HeaderActionsProvider>
  )
}

export default App
