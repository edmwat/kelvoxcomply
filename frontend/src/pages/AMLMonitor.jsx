import { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import api from '../api/client'
import { ShieldCheck, Upload, FileDown, AlertTriangle } from 'lucide-react'

const uploadTransactions = (mfiId, file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/mfis/${mfiId}/aml/upload`, form)
}
const getFlagged = (mfiId) => api.get(`/mfis/${mfiId}/aml/flagged`)
const markSTR = (mfiId, txId) => api.post(`/mfis/${mfiId}/aml/flagged/${txId}/mark-str`)

function flagColor(reason = '') {
  if (reason.includes('Large cash')) return '#DC2626'
  if (reason.includes('structuring') || reason.includes('Round-number')) return '#EA580C'
  return '#185FA5'
}

export default function AMLMonitor() {
  const { mfiId } = useParams()
  const [flagged, setFlagged] = useState([])
  const [selected, setSelected] = useState(new Set())
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState(null)
  const [uploadError, setUploadError] = useState(null)
  const inputRef = useRef()

  const load = () => getFlagged(mfiId).then(r => { setFlagged(r.data); setSelected(new Set()) })
  useEffect(() => { load() }, [mfiId])

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true); setUploadMsg(null); setUploadError(null)
    try {
      const res = await uploadTransactions(mfiId, file)
      const d = res.data
      setUploadMsg(`Imported ${d.total_transactions} transactions — ${d.flagged} flagged for review.`)
      load()
    } catch (err) {
      setUploadError('Upload failed: ' + (err.response?.data?.detail || err.message))
    } finally {
      setUploading(false)
    }
  }

  const handleMarkSTR = async (txId) => { await markSTR(mfiId, txId); load() }
  const toggleSelect = (id) => setSelected(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s })
  const selectAll = (rows) => setSelected(new Set(rows.map(r => r.id)))
  const clearAll = () => setSelected(new Set())
  const strPdfUrl = (ids) => ids?.length ? `/api/v1/mfis/${mfiId}/aml/str/pdf?ids=${ids.join(',')}` : `/api/v1/mfis/${mfiId}/aml/str/pdf`

  const pending = flagged.filter(t => !t.str_generated)
  const done = flagged.filter(t => t.str_generated)
  const selectedList = [...selected]

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>AML Transaction Monitor</h1>
          <p style={{ fontSize: 13, color: '#555555' }}>
            CBK/FRC requirement: Suspicious Transaction Reports must be filed within 48 hours of detection.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexShrink: 0, marginLeft: 20 }}>
          {pending.length > 0 && (
            <a
              href={strPdfUrl(selectedList.length ? selectedList : null)}
              target="_blank" rel="noreferrer"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: '#DC2626', color: '#FFFFFF', textDecoration: 'none',
                padding: '10px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
              }}
            >
              <FileDown size={15} />
              {selectedList.length ? `Download STR (${selectedList.length})` : 'Download STR (all)'}
            </a>
          )}
          <button
            onClick={() => inputRef.current.click()} disabled={uploading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              background: uploading ? '#F5F5F5' : '#F97316',
              color: uploading ? '#9CA3AF' : '#FFFFFF',
              border: 'none', padding: '10px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: uploading ? 'not-allowed' : 'pointer',
            }}
          >
            <Upload size={15} /> {uploading ? 'Processing…' : 'Upload Transactions CSV'}
          </button>
          <input ref={inputRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleUpload} />
        </div>
      </div>

      {uploadMsg && (
        <div style={{ background: '#ECFDF5', borderLeft: '3px solid #059669', color: '#065F46', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 16 }}>
          {uploadMsg}
        </div>
      )}
      {uploadError && (
        <div style={{ background: '#FEF2F2', borderLeft: '3px solid #DC2626', color: '#991B1B', borderRadius: 6, padding: '10px 14px', fontSize: 13, marginBottom: 16 }}>
          {uploadError}
        </div>
      )}

      {flagged.length === 0 && (
        <div style={{
          background: '#ECFDF5', borderLeft: '3px solid #059669',
          color: '#065F46', borderRadius: 8, padding: '24px',
          display: 'flex', alignItems: 'center', gap: 12, fontSize: 14,
        }}>
          <ShieldCheck size={20} />
          No suspicious transactions detected. Upload a transactions CSV to run AML screening.
        </div>
      )}

      {pending.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <span style={{ background: '#DC2626', color: '#FFFFFF', borderRadius: 20, padding: '3px 12px', fontSize: 11, fontWeight: 600 }}>
              {pending.length} PENDING STR
            </span>
            <span style={{ fontSize: 13, color: '#555555', display: 'flex', alignItems: 'center', gap: 5 }}>
              <AlertTriangle size={13} color="#EA580C" /> Action required within 48 hours
            </span>
            <button onClick={() => selectAll(pending)} style={{ fontSize: 12, background: 'none', border: '1px solid #E0E0E0', borderRadius: 6, padding: '3px 12px', cursor: 'pointer', color: '#555555' }}>Select all</button>
            {selected.size > 0 && <button onClick={clearAll} style={{ fontSize: 12, background: 'none', border: '1px solid #E0E0E0', borderRadius: 6, padding: '3px 12px', cursor: 'pointer', color: '#555555' }}>Clear</button>}
          </div>
          <FlaggedTable rows={pending} selected={selected} onToggle={toggleSelect} onMark={handleMarkSTR} showAction />
        </div>
      )}

      {done.length > 0 && (
        <div>
          <h2 style={{ fontSize: 15, fontWeight: 600, color: '#555555', marginBottom: 12 }}>STR Filed ({done.length})</h2>
          <FlaggedTable rows={done} selected={selected} onToggle={toggleSelect} />
        </div>
      )}
    </div>
  )
}

function FlaggedTable({ rows, selected, onToggle, onMark, showAction }) {
  const cols = ['Txn ID', 'Borrower', 'Date', 'Type', 'Amount (KES)', 'Channel', 'Flag Reason']
  if (showAction) cols.push('Action')

  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, overflow: 'hidden' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
        <thead>
          <tr style={{ background: '#1A1A1A' }}>
            <th style={{ padding: '10px 12px', width: 36 }}></th>
            {cols.map(h => (
              <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: '#FFFFFF', fontWeight: 600, fontSize: 12 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={t.id} style={{ borderBottom: '1px solid #F0F0F0', background: selected?.has(t.id) ? '#FFF7ED' : (i % 2 === 0 ? '#FFFFFF' : '#F5F5F5') }}>
              <td style={{ padding: '9px 12px' }}>
                <input type="checkbox" checked={selected?.has(t.id) || false} onChange={() => onToggle?.(t.id)} />
              </td>
              <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: 11, color: '#555555' }}>{t.transaction_id}</td>
              <td style={{ padding: '9px 12px', color: '#1A1A1A' }}>{t.borrower_name || '—'}</td>
              <td style={{ padding: '9px 12px', color: '#1A1A1A' }}>{t.date}</td>
              <td style={{ padding: '9px 12px', textTransform: 'capitalize', color: '#1A1A1A' }}>{t.type}</td>
              <td style={{ padding: '9px 12px', fontWeight: 600, color: '#1A1A1A' }}>{Number(t.amount).toLocaleString()}</td>
              <td style={{ padding: '9px 12px', textTransform: 'capitalize', color: '#555555' }}>{t.channel}</td>
              <td style={{ padding: '9px 12px', color: flagColor(t.flag_reason), fontSize: 12, fontWeight: 500, maxWidth: 260 }}>{t.flag_reason}</td>
              {showAction && (
                <td style={{ padding: '9px 12px' }}>
                  <button
                    onClick={() => onMark(t.id)}
                    style={{ background: '#059669', color: '#FFFFFF', border: 'none', padding: '5px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                  >
                    Mark STR Filed
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
