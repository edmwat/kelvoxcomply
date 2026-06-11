import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMFIs, createMFI } from '../api/client'
import { LayoutDashboard, Upload, Building2, AlertCircle } from 'lucide-react'

export default function MFISetup() {
  const navigate = useNavigate()
  const [mfis, setMfis] = useState([])
  const [mfiLoadError, setMfiLoadError] = useState(false)
  const [form, setForm] = useState({ name: '', cbk_license_number: '', contact_email: '', contact_phone: '' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    getMFIs()
      .then(r => setMfis(r.data))
      .catch(() => setMfiLoadError(true))
  }, [])

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'MFI name is required'
    if (!form.cbk_license_number.trim()) e.cbk_license_number = 'CBK license number is required'
    if (form.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact_email))
      e.contact_email = 'Enter a valid email address'
    if (form.contact_phone && !/^\+?[\d\s\-]{7,15}$/.test(form.contact_phone))
      e.contact_phone = 'Enter a valid phone number'
    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const fieldErrors = validate()
    if (Object.keys(fieldErrors).length > 0) { setErrors(fieldErrors); return }
    setErrors({})
    setSubmitError(null)
    setSubmitting(true)
    try {
      const res = await createMFI(form)
      navigate(`/mfi/${res.data.id}/upload`)
    } catch (err) {
      setSubmitError(err.response?.data?.detail || 'Failed to create MFI')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChange = (key, value) => {
    setForm(f => ({ ...f, [key]: value }))
    if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }))
  }

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>MFI Management</h1>
        <p style={{ fontSize: 14, color: '#555555' }}>Register and manage Microfinance Institutions on the platform.</p>
      </div>

      {/* Load error */}
      {mfiLoadError && (
        <div style={{
          background: '#FFF7ED', borderLeft: '3px solid #F97316',
          color: '#92400E', borderRadius: 6, padding: '12px 16px', fontSize: 13,
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24,
        }}>
          <AlertCircle size={15} /> Could not load registered MFIs. Please refresh the page.
        </div>
      )}

      {/* MFI cards */}
      <div style={{ marginBottom: 36 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1A1A1A', marginBottom: 14 }}>
          Registered MFIs {mfis.length > 0 && <span style={{ fontSize: 14, fontWeight: 400, color: '#888888' }}>({mfis.length})</span>}
        </h2>

        {!mfiLoadError && mfis.length === 0 && (
          <div style={{
            background: '#F5F5F5', border: '1px dashed #E0E0E0', borderRadius: 12,
            padding: '32px 24px', textAlign: 'center', color: '#888888', fontSize: 14,
          }}>
            <Building2 size={32} style={{ marginBottom: 10, opacity: 0.4 }} />
            <div>No MFIs registered yet. Use the form below to add the first one.</div>
          </div>
        )}

        {mfis.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {mfis.map(m => (
              <div key={m.id} style={{
                background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12,
                padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14,
              }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: '#1A1A1A', marginBottom: 4 }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: '#888888', marginBottom: 2 }}>License: {m.cbk_license_number}</div>
                  {m.contact_email && <div style={{ fontSize: 12, color: '#888888' }}>{m.contact_email}</div>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => navigate(`/mfi/${m.id}/dashboard`)}
                    style={{
                      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      background: '#F97316', color: '#FFFFFF', border: 'none',
                      padding: '9px 0', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    <LayoutDashboard size={14} /> Dashboard
                  </button>
                  <button
                    onClick={() => navigate(`/mfi/${m.id}/upload`)}
                    style={{
                      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      background: '#FFFFFF', color: '#1A1A1A', border: '1px solid #E0E0E0',
                      padding: '9px 0', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer',
                    }}
                  >
                    <Upload size={14} /> Upload
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Register form */}
      <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '28px 32px', maxWidth: 480 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1A1A1A', marginBottom: 20 }}>Register New MFI</h2>

        <form onSubmit={handleSubmit} noValidate>
          <FormField label="MFI Name" required value={form.name} onChange={v => handleChange('name', v)} error={errors.name} placeholder="e.g. Faulu Kenya" />
          <FormField label="CBK License Number" required value={form.cbk_license_number} onChange={v => handleChange('cbk_license_number', v)} error={errors.cbk_license_number} placeholder="e.g. MFI/2023/001" />
          <FormField label="Contact Email" type="email" value={form.contact_email} onChange={v => handleChange('contact_email', v)} error={errors.contact_email} placeholder="compliance@mfi.co.ke" />
          <FormField label="Contact Phone" type="tel" value={form.contact_phone} onChange={v => handleChange('contact_phone', v)} error={errors.contact_phone} placeholder="+254 700 000 000" />

          {submitError && (
            <div style={{
              background: '#FEF2F2', borderLeft: '3px solid #DC2626',
              color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 16,
            }}>
              {submitError}
            </div>
          )}

          <button
            type="submit" disabled={submitting}
            style={{
              width: '100%', background: submitting ? '#F5F5F5' : '#F97316',
              color: submitting ? '#9CA3AF' : '#FFFFFF', border: 'none',
              padding: '11px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? 'Registering…' : 'Register & Upload Data'}
          </button>
        </form>
      </div>
    </div>
  )
}

function FormField({ label, required, value, onChange, error, type = 'text', placeholder }) {
  return (
    <div style={{ marginBottom: 16 }}>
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
