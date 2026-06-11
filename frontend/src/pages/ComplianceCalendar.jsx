import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import api from '../api/client'
import { RefreshCw, CheckCircle, AlertTriangle, Info } from 'lucide-react'

const seedCalendar = (mfiId) => api.post(`/mfis/${mfiId}/calendar/seed`)
const getUpcoming = (mfiId) => api.get(`/mfis/${mfiId}/calendar/upcoming?days_ahead=180`)
const markComplete = (mfiId, eventId) => api.post(`/mfis/${mfiId}/calendar/${eventId}/complete`)

const CATEGORY_LABEL = {
  cbk_return: 'CBK Return',
  prudential: 'Prudential',
  aml: 'AML/CFT',
  other: 'Other',
}

const CATEGORY_COLOR = {
  cbk_return: '#185FA5',
  prudential: '#1A1A1A',
  aml: '#DC2626',
  other: '#888888',
}

const URGENCY = {
  critical: {
    card: { background: '#FEF2F2', borderLeft: '4px solid #DC2626' },
    days: '#DC2626',
  },
  warning: {
    card: { background: '#FFF7ED', borderLeft: '4px solid #EA580C' },
    days: '#EA580C',
  },
  normal: {
    card: { background: '#FFFFFF', borderLeft: '4px solid #F0F0F0' },
    days: '#888888',
  },
}

export default function ComplianceCalendar() {
  const { mfiId } = useParams()
  const [events, setEvents] = useState([])
  const [seeding, setSeeding] = useState(false)

  const load = () => getUpcoming(mfiId).then(r => setEvents(r.data))
  useEffect(() => { load() }, [mfiId])

  const handleSeed = async () => {
    setSeeding(true)
    await seedCalendar(mfiId)
    await load()
    setSeeding(false)
  }

  const handleComplete = async (eventId) => { await markComplete(mfiId, eventId); load() }

  const critical = events.filter(e => e.urgency === 'critical')
  const warning  = events.filter(e => e.urgency === 'warning')
  const normal   = events.filter(e => e.urgency === 'normal')

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>Compliance Calendar</h1>
          <p style={{ fontSize: 13, color: '#555555' }}>
            CBK deadlines for the next 6 months. Non-compliance penalty: up to KES 20,000,000.
          </p>
        </div>
        <button
          onClick={handleSeed} disabled={seeding}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: seeding ? '#F5F5F5' : '#F97316',
            color: seeding ? '#9CA3AF' : '#FFFFFF',
            border: 'none', padding: '10px 20px', borderRadius: 8,
            fontSize: 14, fontWeight: 600, cursor: seeding ? 'not-allowed' : 'pointer', flexShrink: 0,
          }}
        >
          <RefreshCw size={15} /> {seeding ? 'Generating…' : 'Refresh Calendar'}
        </button>
      </div>

      {events.length === 0 && (
        <div style={{
          background: '#FFF7ED', borderLeft: '3px solid #F97316',
          color: '#92400E', borderRadius: 8, padding: '20px 24px',
          display: 'flex', alignItems: 'center', gap: 10, fontSize: 14,
        }}>
          <Info size={16} />
          No upcoming events. Click "Refresh Calendar" to generate CBK deadlines.
        </div>
      )}

      {critical.length > 0 && (
        <EventGroup
          title="Critical — Due within 3 days"
          titleColor="#DC2626"
          titleIcon={<AlertTriangle size={14} />}
          events={critical}
          onComplete={handleComplete}
        />
      )}
      {warning.length > 0 && (
        <EventGroup
          title="Due within 7 days"
          titleColor="#EA580C"
          titleIcon={<AlertTriangle size={14} />}
          events={warning}
          onComplete={handleComplete}
        />
      )}
      {normal.length > 0 && (
        <EventGroup
          title="Upcoming"
          titleColor="#555555"
          events={normal}
          onComplete={handleComplete}
        />
      )}
    </div>
  )
}

function EventGroup({ title, titleColor, titleIcon, events, onComplete }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        {titleIcon && <span style={{ color: titleColor }}>{titleIcon}</span>}
        <h2 style={{ fontSize: 13, fontWeight: 600, color: titleColor, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
          {title}
        </h2>
      </div>
      {events.map(e => {
        const u = URGENCY[e.urgency] || URGENCY.normal
        return (
          <div key={e.id} style={{
            ...u.card,
            border: '1px solid #F0F0F0',
            borderRadius: 10,
            padding: '16px 20px',
            marginBottom: 10,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                <span style={{
                  background: CATEGORY_COLOR[e.category] || '#888888',
                  color: '#FFFFFF', fontSize: 11, fontWeight: 600,
                  padding: '2px 10px', borderRadius: 20,
                }}>
                  {CATEGORY_LABEL[e.category] || e.category}
                </span>
                <span style={{ fontWeight: 600, fontSize: 14, color: '#1A1A1A' }}>{e.title}</span>
              </div>
              <div style={{ fontSize: 12, color: '#555555' }}>{e.description}</div>
            </div>
            <div style={{ textAlign: 'right', minWidth: 150, marginLeft: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#1A1A1A' }}>{e.due_date}</div>
              <div style={{ fontSize: 12, color: u.days, fontWeight: 500, marginTop: 2 }}>
                {e.days_until_due === 0 ? 'Due TODAY' : `${e.days_until_due} days`}
              </div>
              <button
                onClick={() => onComplete(e.id)}
                style={{
                  marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 5,
                  background: '#059669', color: '#FFFFFF', border: 'none',
                  padding: '5px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600,
                }}
              >
                <CheckCircle size={12} /> Mark Complete
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
