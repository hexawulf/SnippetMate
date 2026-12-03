import axios from 'axios'
import { auth } from './firebase.js'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use(async (config) => {
  if (import.meta.env.MODE === 'e2e') {
    const mode = new URLSearchParams(location.search).get('e2eAuth') || 'user1'
    config.headers.set('Authorization', mode === 'user2' ? 'Bearer user2' : 'Bearer seed-demo')
    return config
  }
  const u = auth.currentUser
  if (u) config.headers.set('Authorization', `Bearer ${await u.getIdToken()}`)
  return config
})

export default {
  getSnippets(q, tag, sort = 'created', url = '', source = '') {
    return api.get('/snippets', { params: { q, tag, sort, url, source } }).then((res) => res.data)
  },
  getSources() {
    return api.get('/snippets/sources').then((res) => res.data)
  },
  createSnippet(snippet) {
    return api.post('/snippets', snippet)
  },
  updateSnippet(id, snippet) {
    return api.put(`/snippets/${id}`, snippet)
  },
  deleteSnippet(id) {
    return api.delete(`/snippets/${id}`)
  },
  fetchTitle(url) {
    return api.post('/fetch-title', { url }).then((res) => res.data.title)
  },
  fetchMetadata(url) {
    return api.post('/fetch-metadata', { url }).then((res) => res.data)
  },
  exportSnippetsJson() {
    return api.get('/snippets/export').then((res) => res.data)
  },
  importSnippets(body) {
    return api.post('/snippets/import', body).then((res) => res.data)
  },
  getTags() {
    return api.get('/tags').then((res) => res.data)
  }
}
