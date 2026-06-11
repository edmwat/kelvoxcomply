import { useParams } from 'react-router-dom'
import { getCBKReportURL, getCBKPreviewURL } from '../api/client'
import { useState } from 'react'
import { FileDown, Eye, EyeOff, AlertCircle } from 'lucide-react'

export default function CBKReport() {
  const { mfiId } = useParams()
  const [previewing, setPreviewing] = useState(false)

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>CBK Prudential Return</h1>
        <p style={{ fontSize: 14, color: '#555555' }}>
          Generates a formatted PDF report ready for submission to the Central Bank of Kenya.
          Includes portfolio performance, NPL schedule, arrears ageing, loan officer summary, and certification page.
        </p>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
        <a
          href={getCBKReportURL(mfiId)}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#F97316', color: '#FFFFFF', textDecoration: 'none',
            padding: '10px 20px', borderRadius: 8, fontWeight: 600, fontSize: 14,
          }}
        >
          <FileDown size={16} /> Download PDF Report
        </a>
        <button
          onClick={() => setPreviewing(v => !v)}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#FFFFFF', color: '#1A1A1A', border: '1px solid #E0E0E0',
            padding: '10px 20px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer',
          }}
        >
          {previewing ? <><EyeOff size={16} /> Hide Preview</> : <><Eye size={16} /> Preview Report</>}
        </button>
      </div>

      {/* Warning */}
      <div style={{
        background: '#FFF7ED', borderLeft: '3px solid #F97316',
        color: '#92400E', borderRadius: 8, padding: '14px 18px',
        display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14,
      }}>
        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          <strong>Before submitting to CBK:</strong> Verify all figures against your source records.
          Ensure the CEO/MD and CFO sign the certification page. File via the CBK Supervisor Portal.
        </span>
      </div>

      {/* Preview iframe */}
      {previewing && (
        <div style={{ marginTop: 24, background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, overflow: 'hidden' }}>
          <iframe
            src={getCBKPreviewURL(mfiId)}
            style={{ width: '100%', height: 900, border: 'none' }}
            title="CBK Report Preview"
          />
        </div>
      )}
    </div>
  )
}
