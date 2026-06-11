import { useState, useRef, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api, { uploadCSV } from '../api/client'
import { FolderOpen, CheckCircle, XCircle, AlertCircle } from 'lucide-react'

export default function UploadData() {
  const { mfiId } = useParams()
  const navigate = useNavigate()
  const inputRef = useRef()
  const mountedRef = useRef(true)

  const [step, setStep] = useState('idle')
  const [selectedFile, setSelectedFile] = useState(null)
  const [validation, setValidation] = useState(null)
  const [error, setError] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    setError(null); setValidation(null); setSelectedFile(file); setStep('validating')
    const form = new FormData()
    form.append('file', file)
    try {
      const res = await api.post(`/mfis/${mfiId}/uploads/validate`, form)
      setValidation(res.data)
      setStep('preview')
    } catch (err) {
      setError(err.response?.data?.detail || 'Validation failed')
      setStep('idle')
    }
  }

  const handleConfirm = async () => {
    setStep('confirming'); setError(null)
    try {
      const res = await uploadCSV(mfiId, selectedFile)
      const upload = res.data
      if (upload.status === 'complete') {
        setSuccessMsg(`Imported ${upload.rows_imported} loans successfully.`)
        setStep('done')
        setTimeout(() => { if (mountedRef.current) navigate(`/mfi/${mfiId}/dashboard`) }, 1800)
      } else {
        setError(`Import failed: ${upload.error_message}`)
        setStep('preview')
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed')
      setStep('preview')
    }
  }

  const handleReset = () => {
    setStep('idle'); setSelectedFile(null); setValidation(null); setError(null); setSuccessMsg(null)
  }

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>Upload Loan Book</h1>
        <p style={{ fontSize: 14, color: '#555555' }}>
          Required columns: <strong>loan_id, borrower_name, loan_amount</strong>.{' '}
          Optional: disbursement_date, due_date, outstanding_balance, days_in_arrears, loan_status, loan_officer, product_type.
        </p>
      </div>

      {step === 'idle' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '20px 24px' }}>
          <div
            onClick={() => inputRef.current.click()}
            style={{
              border: '2px dashed #F97316', borderRadius: 10,
              padding: '52px 24px', textAlign: 'center',
              cursor: 'pointer', background: '#FFF7ED',
            }}
          >
            <FolderOpen size={40} color="#F97316" style={{ marginBottom: 12 }} />
            <div style={{ fontWeight: 600, fontSize: 15, color: '#1A1A1A', marginBottom: 4 }}>Click to browse for a CSV file</div>
            <div style={{ fontSize: 13, color: '#888888' }}>We'll preview it before importing</div>
          </div>
          <input ref={inputRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleFileSelect} />
          {error && (
            <div style={{ background: '#FEF2F2', borderLeft: '3px solid #DC2626', color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginTop: 12 }}>
              {error}
            </div>
          )}
        </div>
      )}

      {step === 'validating' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '32px 24px', textAlign: 'center', color: '#555555' }}>
          Parsing {selectedFile?.name}…
        </div>
      )}

      {step === 'preview' && validation && (
        <ValidationPreview
          filename={selectedFile?.name}
          validation={validation}
          onConfirm={handleConfirm}
          onCancel={handleReset}
          error={error}
        />
      )}

      {step === 'confirming' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '32px 24px', textAlign: 'center', color: '#555555' }}>
          Importing {selectedFile?.name}…
        </div>
      )}

      {step === 'done' && (
        <div style={{
          background: '#ECFDF5', borderLeft: '3px solid #059669',
          color: '#065F46', borderRadius: 8, padding: '16px 20px',
          display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 500,
        }}>
          <CheckCircle size={18} /> {successMsg}
        </div>
      )}
    </div>
  )
}

function ValidationPreview({ filename, validation, onConfirm, onCancel, error }) {
  const { summary, preview, valid } = validation
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '24px' }}>
      {/* Status bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 13, color: '#555555' }}>{filename}</span>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          background: valid ? '#ECFDF5' : '#FEF2F2',
          color: valid ? '#065F46' : '#991B1B',
          borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 600,
        }}>
          {valid ? <CheckCircle size={12} /> : <XCircle size={12} />}
          {valid ? 'Valid' : 'Issues found'}
        </span>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        {[
          { label: 'Rows', value: summary.total_rows },
          { label: 'Columns', value: summary.columns_found.length },
          { label: 'Optional fields', value: summary.optional_columns_found.length },
        ].map(s => (
          <div key={s.label} style={{ background: '#F5F5F5', borderRadius: 8, padding: '10px 18px', textAlign: 'center', minWidth: 80 }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#F97316' }}>{s.value}</div>
            <div style={{ fontSize: 11, color: '#888888' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {summary.required_columns_missing.length > 0 && (
        <Alert type="danger" icon={<XCircle size={14} />}>
          Missing required columns: <strong>{summary.required_columns_missing.join(', ')}</strong>
        </Alert>
      )}
      {summary.row_issues.map((msg, i) => <Alert key={i} type="warning" icon={<AlertCircle size={14} />}>{msg}</Alert>)}
      {valid && summary.row_issues.length === 0 && (
        <Alert type="success" icon={<CheckCircle size={14} />}>All required columns found. Ready to import.</Alert>
      )}

      {/* Preview table */}
      {preview.length > 0 && (
        <div style={{ overflowX: 'auto', marginTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#555555', marginBottom: 8 }}>
            Preview — first {preview.length} rows
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>
                {Object.keys(preview[0]).map(col => (
                  <th key={col} style={{ background: '#F5F5F5', padding: '8px 12px', textAlign: 'left', border: '1px solid #F0F0F0', fontSize: 11, fontWeight: 600, color: '#555555', whiteSpace: 'nowrap' }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.map((row, i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? '#FFFFFF' : '#F5F5F5' }}>
                  {Object.values(row).map((val, j) => (
                    <td key={j} style={{ padding: '7px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{val}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && (
        <div style={{ background: '#FEF2F2', borderLeft: '3px solid #DC2626', color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginTop: 12 }}>
          {error}
        </div>
      )}

      <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
        <button
          onClick={onConfirm} disabled={!valid}
          title={!valid ? 'Fix the issues above before importing' : undefined}
          style={{
            background: valid ? '#F97316' : '#F5F5F5',
            color: valid ? '#FFFFFF' : '#9CA3AF',
            border: 'none', padding: '10px 24px', borderRadius: 8,
            fontWeight: 600, fontSize: 14, cursor: valid ? 'pointer' : 'not-allowed',
          }}
        >
          Confirm & Import
        </button>
        <button
          onClick={onCancel}
          style={{
            background: '#FFFFFF', color: '#1A1A1A', border: '1px solid #E0E0E0',
            padding: '10px 20px', borderRadius: 8, fontSize: 14, cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

function Alert({ type, icon, children }) {
  const styles = {
    success: { background: '#ECFDF5', borderLeft: '3px solid #059669', color: '#065F46' },
    warning: { background: '#FFF7ED', borderLeft: '3px solid #F97316',  color: '#92400E' },
    danger:  { background: '#FEF2F2', borderLeft: '3px solid #DC2626',  color: '#991B1B' },
  }
  return (
    <div style={{ ...styles[type], borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 8, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <span style={{ flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <span>{children}</span>
    </div>
  )
}
