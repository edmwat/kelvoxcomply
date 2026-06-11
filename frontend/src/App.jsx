import { BrowserRouter, Routes, Route, Link, Navigate, useParams, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import PrivateRoute from './auth/PrivateRoute'
import Login from './pages/Login'
import MFISetup from './pages/MFISetup'
import UploadData from './pages/UploadData'
import Dashboard from './pages/Dashboard'
import AMLMonitor from './pages/AMLMonitor'
import ComplianceCalendar from './pages/ComplianceCalendar'
import CBKReport from './pages/CBKReport'
import AdminUsers from './pages/AdminUsers'
import {
  LayoutDashboard, Upload, FileText, ShieldAlert,
  CalendarClock, Users, LogOut, ChevronLeft,
} from 'lucide-react'

const MFI_NAV = [
  { to: id => `/mfi/${id}/dashboard`,  label: 'Dashboard',          Icon: LayoutDashboard },
  { to: id => `/mfi/${id}/upload`,     label: 'Upload Data',         Icon: Upload },
  { to: id => `/mfi/${id}/report`,     label: 'CBK Report',          Icon: FileText },
  { to: id => `/mfi/${id}/aml`,        label: 'AML Monitor',         Icon: ShieldAlert },
  { to: id => `/mfi/${id}/calendar`,   label: 'Compliance Calendar', Icon: CalendarClock },
]

/* ── Logo ── */
function Logo({ dark = false }) {
  return (
    <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.3px', userSelect: 'none' }}>
      <span style={{ color: dark ? '#1A1A1A' : '#FFFFFF' }}>Kel</span>
      <span style={{ color: '#F97316' }}>vox</span>
      <span style={{ color: '#888888' }}>Comply</span>
    </div>
  )
}

/* ── Sidebar ── */
function Sidebar() {
  const { mfiId } = useParams()
  const { pathname } = useLocation()
  const { user } = useAuth()
  if (!mfiId) return null

  return (
    <aside style={{
      width: 200, minHeight: 'calc(100vh - 68px)', background: '#1A1A1A',
      flexShrink: 0, paddingTop: 12, display: 'flex', flexDirection: 'column',
    }}>
      <nav style={{ flex: 1 }}>
        {MFI_NAV.map(({ to, label, Icon }) => {
          const href = to(mfiId)
          const active = pathname === href
          return (
            <Link key={label} to={href} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 16px', textDecoration: 'none', fontSize: 13,
              fontWeight: active ? 600 : 400,
              color: active ? '#F97316' : '#888888',
              background: active ? 'rgba(249,115,22,0.10)' : 'transparent',
              borderLeft: active ? '3px solid #F97316' : '3px solid transparent',
              transition: 'background 0.15s, color 0.15s',
            }}
            onMouseEnter={e => { if (!active) { e.currentTarget.style.color = '#FFFFFF'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)' } }}
            onMouseLeave={e => { if (!active) { e.currentTarget.style.color = '#888888'; e.currentTarget.style.background = 'transparent' } }}
            >
              <Icon size={16} />
              {label}
            </Link>
          )
        })}
      </nav>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '12px 0' }}>
        <Link to="/" style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '10px 16px', textDecoration: 'none', fontSize: 13, color: '#888888',
        }}
        onMouseEnter={e => { e.currentTarget.style.color = '#FFFFFF' }}
        onMouseLeave={e => { e.currentTarget.style.color = '#888888' }}
        >
          <ChevronLeft size={16} /> All MFIs
        </Link>
        {user?.role === 'admin' && (
          <Link to="/admin/users" style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 16px', textDecoration: 'none', fontSize: 13, color: '#888888',
          }}
          onMouseEnter={e => { e.currentTarget.style.color = '#FFFFFF' }}
          onMouseLeave={e => { e.currentTarget.style.color = '#888888' }}
          >
            <Users size={16} /> Manage Users
          </Link>
        )}
      </div>
    </aside>
  )
}

/* ── Top Bar ── */
function TopNav() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <header style={{
      height: 68, background: '#FFFFFF', borderBottom: '1px solid #F0F0F0',
      display: 'flex', alignItems: 'center', padding: '0 28px', gap: 16,
      position: 'sticky', top: 0, zIndex: 100,
    }}>
      <Link to="/" style={{ textDecoration: 'none' }}><Logo dark /></Link>
      <span style={{ fontSize: 12, color: '#888888', marginLeft: 4 }}>CBK Compliance Platform</span>

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 14 }}>
        {user && (
          <>
            <span style={{ fontSize: 13, color: '#555555' }}>{user.email}</span>
            <span style={{
              fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20,
              background: user.role === 'admin' ? '#1A1A1A' : '#185FA5', color: '#FFFFFF',
            }}>
              {user.role}
            </span>
            <button
              onClick={handleLogout}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                background: 'transparent', border: '1px solid #E0E0E0', color: '#555555',
                padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer',
              }}
            >
              <LogOut size={14} /> Sign out
            </button>
          </>
        )}
      </div>
    </header>
  )
}

/* ── Layout ── */
function Layout({ children }) {
  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', Arial, sans-serif", minHeight: '100vh', background: '#F5F5F5' }}>
      <TopNav />
      <div style={{ display: 'flex' }}>
        <Sidebar />
        <main style={{ flex: 1, padding: 24, minWidth: 0 }}>{children}</main>
      </div>
    </div>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout><MFISetup /></Layout></PrivateRoute>} />
      <Route path="/admin/users" element={<PrivateRoute requireAdmin><Layout><AdminUsers /></Layout></PrivateRoute>} />
      <Route path="/mfi/:mfiId/upload"    element={<PrivateRoute><Layout><UploadData /></Layout></PrivateRoute>} />
      <Route path="/mfi/:mfiId/dashboard" element={<PrivateRoute><Layout><Dashboard /></Layout></PrivateRoute>} />
      <Route path="/mfi/:mfiId/report"    element={<PrivateRoute><Layout><CBKReport /></Layout></PrivateRoute>} />
      <Route path="/mfi/:mfiId/aml"       element={<PrivateRoute><Layout><AMLMonitor /></Layout></PrivateRoute>} />
      <Route path="/mfi/:mfiId/calendar"  element={<PrivateRoute><Layout><ComplianceCalendar /></Layout></PrivateRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
