import axios from 'axios'

const api = axios.create({ baseURL: '/api/v1' })

api.interceptors.request.use(config => {
  const token = localStorage.getItem('kc_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('kc_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

export const getMFIs = () => api.get('/mfis/')
export const createMFI = (data) => api.post('/mfis/', data)
export const getMFI = (id) => api.get(`/mfis/${id}`)

export const uploadCSV = (mfiId, file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/mfis/${mfiId}/uploads/`, form)
}
export const getUploads = (mfiId) => api.get(`/mfis/${mfiId}/uploads/`)
export const getDashboard = (mfiId) => api.get(`/mfis/${mfiId}/dashboard/`)

export const uploadTransactions = (mfiId, file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/mfis/${mfiId}/aml/upload`, form)
}
export const getFlagged = (mfiId) => api.get(`/mfis/${mfiId}/aml/flagged`)
export const markSTR = (mfiId, txId) => api.post(`/mfis/${mfiId}/aml/flagged/${txId}/mark-str`)

export const seedCalendar = (mfiId) => api.post(`/mfis/${mfiId}/calendar/seed`)
export const getUpcoming = (mfiId, days = 180) => api.get(`/mfis/${mfiId}/calendar/upcoming?days_ahead=${days}`)
export const markEventComplete = (mfiId, eventId) => api.post(`/mfis/${mfiId}/calendar/${eventId}/complete`)

export const getNPLTrend = (mfiId) => api.get(`/mfis/${mfiId}/dashboard/npl-trend`)

export const getCBKReportURL = (mfiId) => `/api/v1/mfis/${mfiId}/reports/cbk/pdf`
export const getCBKPreviewURL = (mfiId) => `/api/v1/mfis/${mfiId}/reports/cbk/preview`
