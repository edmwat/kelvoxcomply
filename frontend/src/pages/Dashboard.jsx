import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getDashboard, getNPLTrend } from '../api/client'
import { Upload } from 'lucide-react'

/* ── Helpers ── */
function nplColor(rate) {
  if (rate >= 15) return '#DC2626'
  if (rate >= 5)  return '#EA580C'
  return '#059669'
}

function MetricCard({ label, value, sub, valueColor }) {
  return (
    <div style={{
      background: '#F5F5F5', borderRadius: 8, padding: '16px 20px', minWidth: 150,
    }}>
      <div style={{ fontSize: 11, fontWeight: 500, color: '#555555', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: valueColor || '#1A1A1A', lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#888888', marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

function ArrearsBand({ label, value, color, text }) {
  return (
    <div style={{ background: color, borderRadius: 8, padding: '16px 20px', minWidth: 130 }}>
      <div style={{ fontSize: 11, fontWeight: 500, color: text, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: text, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 11, color: text, marginTop: 4 }}>loans</div>
    </div>
  )
}

/* ── NPL Chart ── */
function NPLTrendChart({ data }) {
  if (!data || data.length === 0) {
    return <p style={{ color: '#888888', fontSize: 13 }}>No upload history yet — upload more loan books to see the trend.</p>
  }
  if (data.length === 1) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ fontSize: 32, fontWeight: 700, color: nplColor(data[0].npl_rate_percent) }}>{data[0].npl_rate_percent}%</div>
        <div style={{ fontSize: 13, color: '#555555' }}>NPL rate as of {data[0].date}<br />Upload more loan books to see trend over time.</div>
      </div>
    )
  }

  const W = 560, H = 160, PAD = { top: 20, right: 20, bottom: 36, left: 44 }
  const chartW = W - PAD.left - PAD.right
  const chartH = H - PAD.top - PAD.bottom
  const maxRate = Math.max(...data.map(d => d.npl_rate_percent), 5)
  const xScale = i => PAD.left + (i / (data.length - 1)) * chartW
  const yScale = v => PAD.top + chartH - ((v / maxRate)) * chartH
  const CBK_THRESHOLD = 5
  const thresholdY = yScale(CBK_THRESHOLD)
  const points = data.map((d, i) => `${xScale(i)},${yScale(d.npl_rate_percent)}`).join(' ')
  const areaPoints = [
    `${PAD.left},${PAD.top + chartH}`,
    ...data.map((d, i) => `${xScale(i)},${yScale(d.npl_rate_percent)}`),
    `${PAD.left + chartW},${PAD.top + chartH}`,
  ].join(' ')
  const yTicks = [0, Math.round(maxRate / 2), Math.round(maxRate)]

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', maxWidth: W }}>
      {yTicks.map(v => (
        <g key={v}>
          <line x1={PAD.left} x2={PAD.left + chartW} y1={yScale(v)} y2={yScale(v)} stroke="#F0F0F0" strokeWidth="1" />
          <text x={PAD.left - 6} y={yScale(v) + 4} textAnchor="end" fontSize="10" fill="#888888">{v}%</text>
        </g>
      ))}
      {CBK_THRESHOLD <= maxRate && (
        <g>
          <line x1={PAD.left} x2={PAD.left + chartW} y1={thresholdY} y2={thresholdY} stroke="#DC2626" strokeWidth="1" strokeDasharray="4 3" opacity="0.6" />
          <text x={PAD.left + chartW + 2} y={thresholdY + 4} fontSize="9" fill="#DC2626">CBK 5%</text>
        </g>
      )}
      <polygon points={areaPoints} fill="#F97316" opacity="0.07" />
      <polyline points={points} fill="none" stroke="#F97316" strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={i}>
          <circle cx={xScale(i)} cy={yScale(d.npl_rate_percent)} r="4" fill={nplColor(d.npl_rate_percent)} />
          <text x={xScale(i)} y={yScale(d.npl_rate_percent) - 9} textAnchor="middle" fontSize="10" fill={nplColor(d.npl_rate_percent)} fontWeight="600">
            {d.npl_rate_percent}%
          </text>
          <text x={xScale(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="#888888">{d.date.slice(5)}</text>
        </g>
      ))}
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + chartH} stroke="#F0F0F0" strokeWidth="1" />
      <line x1={PAD.left} x2={PAD.left + chartW} y1={PAD.top + chartH} y2={PAD.top + chartH} stroke="#F0F0F0" strokeWidth="1" />
    </svg>
  )
}

/* ── Card wrapper ── */
function Card({ children, style }) {
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #F0F0F0', borderRadius: 12, padding: '20px 24px', ...style }}>
      {children}
    </div>
  )
}

/* ── Page ── */
export default function Dashboard() {
  const { mfiId } = useParams()
  const [data, setData] = useState(null)
  const [trend, setTrend] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    getDashboard(mfiId)
      .then(r => setData(r.data))
      .catch(() => setError('Failed to load dashboard'))
    getNPLTrend(mfiId)
      .then(r => setTrend(r.data))
      .catch(() => setTrend([]))
  }, [mfiId])

  if (error) return (
    <div style={{ background: '#FEF2F2', borderLeft: '3px solid #DC2626', color: '#991B1B', borderRadius: 6, padding: '12px 16px', fontSize: 14 }}>
      {error}
    </div>
  )
  if (!data) return <p style={{ color: '#888888', padding: '40px 0' }}>Loading…</p>

  const p = data.portfolio

  if (!p || Object.keys(p).length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 24px' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>📂</div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: '#1A1A1A', marginBottom: 8 }}>No loan data yet</h2>
        <p style={{ color: '#555555', fontSize: 14, marginBottom: 28 }}>
          Upload a loan book CSV to see portfolio metrics, NPL rates, and arrears analysis.
        </p>
        <a
          href={`/mfi/${mfiId}/upload`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#F97316', color: '#FFFFFF', padding: '11px 24px',
            borderRadius: 8, textDecoration: 'none', fontSize: 14, fontWeight: 600,
          }}
        >
          <Upload size={15} /> Upload Loan Book
        </a>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A' }}>{data.mfi.name}</h1>
        <p style={{ fontSize: 13, color: '#888888', marginTop: 2 }}>Portfolio Dashboard</p>
      </div>

      {/* Key metrics */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <MetricCard label="Total Loans" value={p.total_loans} />
        <MetricCard label="Total Portfolio" value={`KES ${(p.total_portfolio_kes / 1000).toFixed(0)}K`} />
        <MetricCard label="Outstanding" value={`KES ${(p.total_outstanding_kes / 1000).toFixed(0)}K`} />
        <MetricCard
          label="NPL Rate"
          value={`${p.npl_rate_percent}%`}
          sub={`${p.npl_count} loans · KES ${(p.npl_balance_kes / 1000).toFixed(0)}K`}
          valueColor={nplColor(p.npl_rate_percent)}
        />
        <MetricCard label="90+ Days Arrears" value={p.arrears_90_plus_days} valueColor={p.arrears_90_plus_days > 0 ? '#EA580C' : '#059669'} />
        <MetricCard label="Written Off" value={p.written_off_count} sub={`KES ${(p.write_off_amount_kes / 1000).toFixed(0)}K`} valueColor={p.written_off_count > 0 ? '#DC2626' : '#1A1A1A'} />
      </div>

      {/* NPL Trend */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: '#1A1A1A' }}>NPL Rate Trend</h3>
          <span style={{ fontSize: 12, color: '#888888' }}>per loan book upload · CBK threshold 5%</span>
        </div>
        <NPLTrendChart data={trend} />
      </Card>

      {/* Arrears Ageing */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <ArrearsBand label="30–59 Days" value={p.arrears_30_59_days} color="#FFF7ED" text="#92400E" />
        <ArrearsBand label="60–89 Days" value={p.arrears_60_89_days} color="#FFEDD5" text="#7C2D12" />
        <ArrearsBand label="90+ Days (NPL)" value={p.arrears_90_plus_days} color="#FEF2F2" text="#991B1B" />
      </div>

      {/* By Loan Officer */}
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: '#1A1A1A', marginBottom: 16 }}>By Loan Officer</h3>
        <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#F5F5F5' }}>
              {['Officer', 'Loans', 'Portfolio (KES)', 'NPL'].map(h => (
                <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#555555', border: '1px solid #F0F0F0' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(p.by_loan_officer).map(([officer, stats]) => (
              <tr key={officer}>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{officer}</td>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{stats.loans}</td>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{stats.portfolio.toLocaleString()}</td>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: stats.npl > 0 ? '#DC2626' : '#059669', fontWeight: stats.npl > 0 ? 600 : 400 }}>{stats.npl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* By Product Type */}
      <Card>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: '#1A1A1A', marginBottom: 16 }}>By Product Type</h3>
        <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#F5F5F5' }}>
              {['Product', 'Loans', 'Portfolio (KES)'].map(h => (
                <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#555555', border: '1px solid #F0F0F0' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(p.by_product_type).map(([product, stats]) => (
              <tr key={product}>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{product}</td>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{stats.loans}</td>
                <td style={{ padding: '10px 12px', border: '1px solid #F0F0F0', color: '#1A1A1A' }}>{stats.portfolio.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
