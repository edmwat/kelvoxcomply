import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import axios from 'axios'
import { UserPlus, UserX } from 'lucide-react'

export default function AdminUsers() {
  const { token } = useAuth()
  const [users, setUsers] = useState([])
  const [mfis, setMfis] = useState([])
  const [form, setForm] = useState({ email: '', password: '', full_name: '', role: 'mfi_user', mfi_id: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const api = axios.create({ baseURL: '/api/v1', headers: { Authorization: `Bearer ${token}` } })

  const load = () => {
    api.get('/auth/users').then(r => setUsers(r.data))
    api.get('/mfis/').then(r => setMfis(r.data))
  }

  useEffect(() => { load() }, [])

  const validate = () => {
    const e = {}
    if (!form.email.trim()) e.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Invalid email'
    if (!form.password.trim()) e.password = 'Password is required'
    else if (form.password.length < 6) e.password = 'Minimum 6 characters'
    return e
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    const fieldErrors = validate()
    if (Object.keys(fieldErrors).length > 0) { setErrors(fieldErrors); return }
    setErrors({}); setError(null); setSuccess(null)
    try {
      const body = { ...form, mfi_id: form.mfi_id ? Number(form.mfi_id) : null }
      await api.post('/auth/users', body)
      setSuccess('User created successfully.')
      setForm({ email: '', password: '', full_name: '', role: 'mfi_user', mfi_id: '' })
      load()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create user')
    }
  }

  const handleDeactivate = async (id) => { await api.patch(`/auth/users/${id}/deactivate`); load() }

  const handleChange = (key, value) => {
    setForm(f => ({ ...f, [key]: value }))
    if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }))
  }

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>User Management</h1>
        <p style={{ fontSize: 14, color: '#555555' }}>Create and manage platform users.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Create form */}
        <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '24px' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#1A1A1A', marginBottom: 20 }}>Add User</h2>
          <form onSubmit={handleCreate} noValidate>
            <FormField label="Email" required value={form.email} onChange={v => handleChange('email', v)} type="email" placeholder="user@mfi.co.ke" error={errors.email} />
            <FormField label="Password" required value={form.password} onChange={v => handleChange('password', v)} type="password" placeholder="Min. 6 characters" error={errors.password} />
            <FormField label="Full Name" value={form.full_name} onChange={v => handleChange('full_name', v)} placeholder="Jane Wanjiku" />

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555555', marginBottom: 6 }}>Role</label>
              <select
                value={form.role} onChange={e => handleChange('role', e.target.value)}
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #E0E0E0', borderRadius: 8, fontSize: 14, color: '#1A1A1A', background: '#FFFFFF' }}
              >
                <option value="mfi_user">MFI User</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {form.role === 'mfi_user' && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555555', marginBottom: 6 }}>MFI</label>
                <select
                  value={form.mfi_id} onChange={e => handleChange('mfi_id', e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', border: '1px solid #E0E0E0', borderRadius: 8, fontSize: 14, color: '#1A1A1A', background: '#FFFFFF' }}
                >
                  <option value="">— Select MFI —</option>
                  {mfis.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
            )}

            {error && (
              <div style={{ background: '#FEF2F2', borderLeft: '3px solid #DC2626', color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 14 }}>
                {error}
              </div>
            )}
            {success && (
              <div style={{ background: '#ECFDF5', borderLeft: '3px solid #059669', color: '#065F46', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 14 }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                background: '#F97316', color: '#FFFFFF', border: 'none',
                padding: '10px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}
            >
              <UserPlus size={15} /> Create User
            </button>
          </form>
        </div>

        {/* Users table */}
        <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, overflow: 'hidden' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#1A1A1A' }}>
                {['Name', 'Email', 'Role', 'MFI', 'Status', ''].map(h => (
                  <th key={h} style={{ padding: '12px 14px', textAlign: 'left', color: '#FFFFFF', fontWeight: 600, fontSize: 12 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#888888', fontSize: 13 }}>No users found.</td>
                </tr>
              )}
              {users.map((u, i) => (
                <tr key={u.id} style={{ borderBottom: '1px solid #F0F0F0', background: i % 2 === 0 ? '#FFFFFF' : '#F5F5F5' }}>
                  <td style={{ padding: '11px 14px', color: '#1A1A1A', fontWeight: 500 }}>{u.full_name || '—'}</td>
                  <td style={{ padding: '11px 14px', color: '#555555' }}>{u.email}</td>
                  <td style={{ padding: '11px 14px' }}>
                    <span style={{
                      background: u.role === 'admin' ? '#1A1A1A' : '#185FA5',
                      color: '#FFFFFF', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
                    }}>
                      {u.role}
                    </span>
                  </td>
                  <td style={{ padding: '11px 14px', color: '#555555' }}>
                    {u.mfi_id ? mfis.find(m => m.id === u.mfi_id)?.name || `MFI #${u.mfi_id}` : '—'}
                  </td>
                  <td style={{ padding: '11px 14px' }}>
                    <span style={{
                      fontSize: 12, fontWeight: 600,
                      color: u.is_active ? '#059669' : '#DC2626',
                    }}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td style={{ padding: '11px 14px' }}>
                    {u.is_active && (
                      <button
                        onClick={() => handleDeactivate(u.id)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          background: 'none', border: '1px solid #DC2626', color: '#DC2626',
                          padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 500,
                        }}
                      >
                        <UserX size={12} /> Disable
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function FormField({ label, required, value, onChange, error, type = 'text', placeholder }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555555', marginBottom: 6 }}>
        {label}{required && <span style={{ color: '#DC2626', marginLeft: 2 }}>*</span>}
      </label>
      <input
        type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{
          width: '100%', padding: '10px 14px', fontSize: 14, color: '#1A1A1A',
          background: '#FFFFFF', border: `1px solid ${error ? '#DC2626' : '#E0E0E0'}`,
          borderRadius: 8,
        }}
      />
      {error && <div style={{ color: '#DC2626', fontSize: 12, marginTop: 4 }}>{error}</div>}
    </div>
  )
}
