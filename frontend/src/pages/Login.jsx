import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import axios from 'axios'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [demoing, setDemoing] = useState(false)

  const handleDemo = async () => {
    setDemoing(true)
    try {
      const res = await axios.post('/api/v1/demo/seed')
      const mfiId = res.data.mfi_id
      await login('admin@kelvoxcomply.com', 'admin1234')
      navigate(`/mfi/${mfiId}/dashboard`)
    } catch {
      setError('Demo load failed — make sure the backend is running.')
    } finally {
      setDemoing(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const user = await login(email, password)
      navigate(user.mfi_id ? `/mfi/${user.mfi_id}/dashboard` : '/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', background: '#F5F5F5',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Plus Jakarta Sans', Arial, sans-serif",
    }}>
      <div style={{
        background: '#FFFFFF', borderRadius: 16, padding: '44px 48px',
        width: 400, boxShadow: '0 4px 32px rgba(0,0,0,0.08)',
        border: '1px solid #F0F0F0',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.4px', marginBottom: 6 }}>
            <span style={{ color: '#1A1A1A' }}>Kel</span>
            <span style={{ color: '#F97316' }}>vox</span>
            <span style={{ color: '#888888' }}>Comply</span>
          </div>
          <div style={{ fontSize: 13, color: '#888888' }}>CBK Compliance Platform</div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555555', marginBottom: 6 }}>
              Email
            </label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)} required
              placeholder="your@email.com"
              style={{
                width: '100%', padding: '10px 14px', border: '1px solid #E0E0E0',
                borderRadius: 8, fontSize: 14, background: '#FFFFFF', color: '#1A1A1A',
              }}
            />
          </div>
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555555', marginBottom: 6 }}>
              Password
            </label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)} required
              placeholder="••••••••"
              style={{
                width: '100%', padding: '10px 14px', border: '1px solid #E0E0E0',
                borderRadius: 8, fontSize: 14, background: '#FFFFFF', color: '#1A1A1A',
              }}
            />
          </div>

          {error && (
            <div style={{
              background: '#FEF2F2', borderLeft: '3px solid #DC2626',
              color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 16,
            }}>
              {error}
            </div>
          )}

          <button
            type="submit" disabled={loading}
            style={{
              width: '100%', background: loading ? '#F5F5F5' : '#F97316',
              color: loading ? '#9CA3AF' : '#FFFFFF', border: 'none',
              padding: '11px', borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div style={{ borderTop: '1px solid #F0F0F0', marginTop: 28, paddingTop: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: '#888888', marginBottom: 12 }}>Want to see it in action first?</div>
          <button
            onClick={handleDemo} disabled={demoing}
            style={{
              width: '100%', background: '#FFFFFF', color: '#F97316',
              border: '1px solid #F97316', padding: '10px', borderRadius: 8,
              fontSize: 14, fontWeight: 600, cursor: demoing ? 'not-allowed' : 'pointer',
              opacity: demoing ? 0.7 : 1,
            }}
          >
            {demoing ? 'Loading demo…' : 'Try Demo — Load Sample MFI Data'}
          </button>
          <div style={{ fontSize: 11, color: '#888888', marginTop: 8 }}>
            Loads a realistic Kenyan MFI with loans, AML alerts & compliance deadlines
          </div>
        </div>
      </div>
    </div>
  )
}
