import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { HeaderActionsProvider } from './contexts/HeaderActionsContext'
import { EnvironmentProvider } from './contexts/EnvironmentContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Transactions from './pages/Transactions'
import Goals from './pages/Goals'
import CashFlow from './pages/CashFlow'
import Accounts from './pages/Accounts'
import Categories from './pages/Categories'
import Recurring from './pages/Recurring'

import { SidebarProvider } from './contexts/SidebarContext'

function App() {
  return (
    <EnvironmentProvider>
      <SidebarProvider>
        <HeaderActionsProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/goals" element={<Goals />} />
                <Route path="/cashflow" element={<CashFlow />} />
                <Route path="/accounts" element={<Accounts />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/recurrings" element={<Recurring />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </HeaderActionsProvider>
      </SidebarProvider>
    </EnvironmentProvider>
  )
}

export default App
