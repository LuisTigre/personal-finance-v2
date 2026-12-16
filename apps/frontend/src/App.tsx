import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { HeaderActionsProvider } from './contexts/HeaderActionsContext'
import { EnvironmentProvider } from './contexts/EnvironmentContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TransactionsV2 from './pages/TransactionsV2'
import MockupReference from './pages/MockupReference'
import Goals from './pages/Goals'
import CashFlow from './pages/CashFlow'
import Accounts from './pages/Accounts'
import Categories from './pages/Categories'
import Recurring from './pages/Recurring'
import Settings from './pages/Settings'
import CatalogAdmin from './pages/CatalogAdmin'
import Prices from './pages/Prices'
import Automation from './pages/Automation'

import { SidebarProvider } from './contexts/SidebarContext'
import { TagsProvider } from './contexts/TagsContext'
import { GoalsProvider } from './contexts/GoalsContext'
import { TransactionsProvider } from './contexts/TransactionsContext'
import { RulesProvider } from './contexts/RulesContext'
import { AuthProvider } from './contexts/AuthContext'
import { BackgroundReceiptScanProvider } from './contexts/BackgroundReceiptScanContext'
import { RecurringEventsProvider } from './contexts/RecurringEventsContext'
import BackgroundScanToast from './components/BackgroundScanToast'
import ProtectedRoute from './components/Auth/ProtectedRoute'

function App() {
  return (
    <AuthProvider>
      <EnvironmentProvider>
        <BackgroundReceiptScanProvider>
          <RulesProvider>
            <RecurringEventsProvider>
              <TagsProvider>
                <TransactionsProvider>
                  <GoalsProvider>
                    <SidebarProvider>
                      <HeaderActionsProvider>
                        <BrowserRouter>
                          <ProtectedRoute>
                            <Layout>
                              <Routes>
                                <Route path="/" element={<Dashboard />} />
                                <Route path="/transactions/:id?" element={<TransactionsV2 />} />
                                {/* The Activity page used to live here; old links and bookmarks still land on it. */}
                                <Route path="/transactions-v2/*" element={<Navigate to="/transactions" replace />} />
                                <Route path="/mockup-reference" element={<MockupReference />} />
                                <Route path="/goals/:id?" element={<Goals />} />
                                <Route path="/cashflow" element={<CashFlow />} />
                                <Route path="/accounts/:id?" element={<Accounts />} />
                                <Route path="/categories" element={<Categories />} />
                                <Route path="/recurrings" element={<Recurring />} />
                                <Route path="/automation" element={<Automation />} />
                                <Route path="/prices" element={<Prices />} />
                                <Route path="/settings" element={<Settings />} />
                                <Route path="/admin/catalog" element={<CatalogAdmin />} />
                              </Routes>
                              <BackgroundScanToast />
                            </Layout>
                          </ProtectedRoute>
                        </BrowserRouter>
                      </HeaderActionsProvider>
                    </SidebarProvider>
                  </GoalsProvider>
                </TransactionsProvider>
              </TagsProvider>
            </RecurringEventsProvider>
          </RulesProvider>
        </BackgroundReceiptScanProvider>
      </EnvironmentProvider>
    </AuthProvider>
  )
}

export default App
