<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import NavBar from './components/NavBar.vue'
import SearchBar from './components/SearchBar.vue'
import TagSidebar from './components/TagSidebar.vue'
import SnippetList from './components/SnippetList.vue'
import SnippetFormModal from './components/SnippetFormModal.vue'
import DemoView from './demo/DemoView.vue'
import api from './services/api.js'
import { useAuth } from './composables/useAuth.js'
import { snippetToMarkdown, downloadFile } from './utils/markdown.js'
import { apiErrorMessage, logApiError } from './utils/safety.js'
import { resolveInitialTheme, applyTheme } from './utils/theme.js'
import { fireDialog } from './utils/swal.js'
import {
  parsePrefill,
  storePrefill,
  takeStoredPrefill,
  peekStoredPrefill
} from './utils/prefill.js'
import pkg from '../package.json'

const { user, authLoading, signIn, logout } = useAuth()

const version = pkg.version
const theme = ref(resolveInitialTheme())
// Path-based /demo route (no router): read-only demo when signed out,
// exits to the normal app as soon as a real user is signed in.
const route = ref(window.location.pathname)
const isDemoRoute = computed(() => route.value.startsWith('/demo'))

function goDemo() {
  window.history.replaceState(null, '', '/demo')
  route.value = '/demo'
}
function goHome() {
  window.history.replaceState(null, '', '/')
  route.value = '/'
}
const searchQuery = ref('')
const modalRef = ref(
  /** @type {{ open: (snippet?: any) => void, openPrefill: (p: { url: string, title: string, quote: string }) => void } | null} */ (
    null
  )
)
const snippets = ref([])
const tags = ref([])
const sources = ref([])
const activeTag = ref('')
const activeSource = ref('')
const activeUrl = ref('')
const sortOrder = ref('created')
const loadError = ref('')

function toggleTheme() {
  theme.value = applyTheme(theme.value === 'dark' ? 'light' : 'dark')
}

// Incremented on logout to discard any in-flight requests from the previous session.
let loadEpoch = 0

// Each list request gets a number; only the newest one may update the list.
// Without it a slow response to an earlier search could overwrite the result
// of a later one.
let listRequest = 0
let timer

async function loadSnippets() {
  if (!user.value) return
  const epoch = loadEpoch
  const request = ++listRequest
  try {
    const data = await api.getSnippets(
      searchQuery.value,
      activeTag.value,
      sortOrder.value,
      activeUrl.value,
      activeSource.value
    )
    if (epoch === loadEpoch && request === listRequest) {
      snippets.value = data
      loadError.value = ''
    }
  } catch (err) {
    logApiError('Loading snippets', err)
    if (epoch === loadEpoch && request === listRequest) {
      loadError.value = apiErrorMessage(err, 'Could not load your snippets.')
    }
  }
}

async function loadTags() {
  if (!user.value) return
  const epoch = loadEpoch
  try {
    const data = await api.getTags()
    if (epoch === loadEpoch) tags.value = data
  } catch (err) {
    logApiError('Loading tags', err)
  }
}

async function loadSources() {
  if (!user.value) return
  const epoch = loadEpoch
  try {
    const data = await api.getSources()
    if (epoch === loadEpoch) sources.value = data
  } catch (err) {
    logApiError('Loading sources', err)
  }
}

function clearAll() {
  clearTimeout(timer)
  loadEpoch++
  snippets.value = []
  tags.value = []
  sources.value = []
  searchQuery.value = ''
  activeTag.value = ''
  activeSource.value = ''
  activeUrl.value = ''
  loadError.value = ''
}

function retryLoad() {
  loadSnippets()
  loadTags()
}

function selectTag(name) {
  activeTag.value = activeTag.value === name ? '' : name
  loadSnippets()
}

function selectSource(name) {
  activeSource.value = activeSource.value === name ? '' : name
  if (activeSource.value) activeUrl.value = ''
  loadSnippets()
}

// "More clips from this article": filter by the exact source URL.
function selectUrl(url) {
  activeUrl.value = activeUrl.value === url ? '' : url
  if (activeUrl.value) activeSource.value = ''
  loadSnippets()
}

/** @param {Event} event */
function onSortChange(event) {
  const target = /** @type {HTMLSelectElement} */ (event.target)
  sortOrder.value = target.value
  loadSnippets()
}

// Called by the form, which waits for it: a rejected promise keeps the form
// open with the error shown. The refresh afterwards is not part of the save.
async function handleSave(payload) {
  const { id, ...data } = payload
  if (id) await api.updateSnippet(id, data)
  else await api.createSnippet(data)
  loadSnippets()
  loadTags()
  loadSources()
}

async function handleDelete(id) {
  try {
    await api.deleteSnippet(id)
  } catch (err) {
    fireDialog('Not deleted', apiErrorMessage(err, 'Could not delete the snippet.'), 'error')
    return
  }
  await loadSnippets()
  await loadTags()
  await loadSources()
}

function handleExportAll() {
  if (snippets.value.length === 0) return
  const mdContent = snippets.value.map(snippetToMarkdown).join('\n---\n\n')
  downloadFile(mdContent, 'snippets-export.md')
}

async function handleExportJson() {
  try {
    const data = await api.exportSnippetsJson()
    downloadFile(JSON.stringify(data, null, 2), 'snippetmate-export.json', 'application/json')
  } catch (err) {
    logApiError('Export JSON', err)
    fireDialog('Export failed', apiErrorMessage(err, 'Could not export your snippets.'), 'error')
  }
}

async function handleImported() {
  await loadSnippets()
  await loadTags()
  await loadSources()
}

// Bookmarklet / share-target prefill. The URL is cleaned so a reload does not
// re-apply it; when signed out the prefill waits in sessionStorage across the
// Google sign-in. Prefill NEVER saves by itself — the modal opens and the user
// must press Save.
function applyPrefillFromUrl() {
  const prefill = parsePrefill(window.location.search)
  if (!prefill) return
  window.history.replaceState(null, '', window.location.pathname)
  if (user.value) {
    modalRef.value?.openPrefill(prefill)
  } else {
    storePrefill(prefill)
  }
}

onMounted(() => {
  applyPrefillFromUrl()
  // e2e/production sign-in state may already be resolved before mount
  if (user.value) {
    const stored = takeStoredPrefill()
    if (stored) modalRef.value?.openPrefill(stored)
  }
})

watch(
  user,
  (u) => {
    if (u) {
      if (isDemoRoute.value) goHome()
      loadSnippets()
      loadTags()
      loadSources()
      // after a real sign-in the modal exists: consume the stored prefill
      const stored = peekStoredPrefill()
      if (stored && modalRef.value) {
        takeStoredPrefill()
        modalRef.value.openPrefill(stored)
      }
    } else {
      clearAll()
    }
  },
  { immediate: true }
)

// Debounce search input.
watch(searchQuery, () => {
  clearTimeout(timer)
  timer = setTimeout(loadSnippets, 250)
})
</script>

<template>
  <!-- Auth loading: block render until Firebase resolves state to prevent flicker. -->
  <div v-if="authLoading" class="sm-loading-screen">
    <div class="spinner-border text-primary" role="status">
      <span class="visually-hidden">Loading…</span>
    </div>
  </div>

  <DemoView
    v-else-if="isDemoRoute && !user"
    :theme="theme"
    @toggle-theme="toggleTheme"
    @go-home="goHome"
  />

  <div v-else-if="!user" class="sm-signin-screen px-3 py-4">
    <button
      type="button"
      class="btn btn-outline-secondary btn-sm position-fixed top-0 end-0 m-3 sm-mode-toggle"
      :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
      :title="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
      @click="toggleTheme"
    >
      <i :class="theme === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars'" aria-hidden="true"></i>
    </button>

    <main class="sm-signin-wrap">
      <div class="card shadow-sm p-4 sm-signin-card">
        <div class="d-flex align-items-center justify-content-center gap-2 mb-2">
          <span
            class="sm-brand-tile d-inline-flex align-items-center justify-content-center rounded-3 text-white"
          >
            <i class="bi bi-code-square fs-5" aria-hidden="true"></i>
          </span>
          <h1 class="h3 fw-bold mb-0">SnippetMate</h1>
        </div>
        <h2 class="sm-signin-title">Keep the passages you’ll want to find again.</h2>
        <p class="text-muted text-center mb-4">Clip it while you read. Find it weeks later.</p>

        <ul class="list-unstyled small mb-4 text-start">
          <li class="mb-2 d-flex align-items-start gap-2">
            <i class="bi bi-tags text-primary mt-1" aria-hidden="true"></i>
            <span
              >Clip a passage from any article with the bookmarklet or Share → SnippetMate, then
              find it again by source, topic or words.</span
            >
          </li>
          <li class="mb-2 d-flex align-items-start gap-2">
            <i class="bi bi-arrow-left-right text-primary mt-1" aria-hidden="true"></i>
            <span>Remember publication, author and date; export as Markdown or JSON.</span>
          </li>
          <li class="d-flex align-items-start gap-2">
            <i class="bi bi-shield-lock text-primary mt-1" aria-hidden="true"></i>
            <span>Private per-user collection signed in with your Google account.</span>
          </li>
        </ul>

        <button type="button" class="btn btn-primary w-100 mb-2" @click="signIn">
          <i class="bi bi-google me-2" aria-hidden="true"></i>Sign in with Google
        </button>
        <button type="button" class="btn btn-outline-primary btn-sm w-100 mb-2" @click="goDemo">
          <i class="bi bi-play me-2" aria-hidden="true"></i>Try the demo (no sign-in)
        </button>
        <a
          href="https://github.com/hexawulf/SnippetMate"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-outline-secondary btn-sm w-100"
        >
          <i class="bi bi-github me-2" aria-hidden="true"></i>View on GitHub
        </a>
      </div>

      <footer class="text-center text-muted small mt-3">
        SnippetMate v{{ version }} · MIT License · Built by
        <a href="https://0xwulf.dev" target="_blank" rel="noopener noreferrer">0xWulf</a>
      </footer>
    </main>
  </div>

  <div v-else id="snippetmate-app">
    <NavBar
      :user="user"
      :theme="theme"
      @add="modalRef?.open()"
      @export-all="handleExportAll"
      @export-json="handleExportJson"
      @imported="handleImported"
      @logout="logout"
      @toggle-theme="toggleTheme"
    />
    <SearchBar v-model="searchQuery" />

    <div class="d-flex flex-column flex-md-row sm-app-layout">
      <TagSidebar
        :tags="tags"
        :active="activeTag"
        :sources="sources"
        :active-source="activeSource"
        :snippet-count="snippets.length"
        @select="selectTag"
        @select-source="selectSource"
      />
      <main class="sm-workspace flex-grow-1">
        <div class="sm-workspace-inner">
          <div class="sm-workspace-heading">
            <div>
              <p class="sm-eyebrow mb-1">YOUR PERSONAL LIBRARY</p>
              <h1 class="h3 mb-0">
                {{
                  activeSource
                    ? activeSource
                    : activeTag
                      ? activeTag
                      : activeUrl
                        ? 'Clips from one article'
                        : 'All snippets'
                }}
              </h1>
            </div>
            <div class="d-flex align-items-center gap-2">
              <label class="sm-note-count d-flex align-items-center gap-1 mb-0">
                <span class="visually-hidden">Sort snippets</span>
                <select
                  class="form-select form-select-sm sm-sort-select"
                  :value="sortOrder"
                  aria-label="Sort snippets"
                  @change="onSortChange"
                >
                  <option value="created">Newest saved</option>
                  <option value="published">Article date</option>
                </select>
              </label>
              <span class="sm-note-count"
                >{{ snippets.length }} {{ snippets.length === 1 ? 'note' : 'notes' }}</span
              >
            </div>
          </div>

          <div
            v-if="loadError"
            class="alert alert-danger d-flex align-items-center justify-content-between gap-2 mb-3"
            role="alert"
          >
            <span>{{ loadError }}</span>
            <button
              type="button"
              class="btn btn-sm btn-outline-danger flex-shrink-0"
              @click="retryLoad"
            >
              Retry
            </button>
          </div>
          <SnippetList
            v-if="!loadError || snippets.length"
            :snippets="snippets"
            :filtered="Boolean(searchQuery.trim() || activeTag || activeSource || activeUrl)"
            @edit="modalRef?.open($event)"
            @delete="handleDelete"
            @select-tag="selectTag"
            @select-url="selectUrl"
          />
        </div>
      </main>
    </div>
    <SnippetFormModal ref="modalRef" :save-snippet="handleSave" />
  </div>
</template>

<style>
#snippetmate-app {
  overflow-x: hidden;
  min-height: 100vh;
}

.sm-header-bar {
  background-color: var(--sm-header-bg);
  color: var(--sm-header-fg);
}

.sm-brand-tile {
  width: 36px;
  height: 36px;
  background-color: var(--sm-brand);
}

.sm-brand-tile-sm {
  width: 28px;
  height: 28px;
  background-color: var(--sm-brand);
  border: 1px solid var(--sm-header-border);
}

.sm-nav-btn {
  color: var(--sm-header-fg);
  border-color: var(--sm-header-border);
  background-color: transparent;
}
.sm-nav-btn:hover,
.sm-nav-btn:focus-visible {
  color: var(--sm-header-fg);
  border-color: var(--sm-header-fg);
  background-color: rgba(255, 255, 255, 0.14);
}

.sm-nav-cta {
  background-color: var(--sm-cta-bg);
  color: var(--sm-cta-fg);
  border-color: var(--sm-cta-bg);
  font-weight: 600;
}
.sm-nav-cta:hover,
.sm-nav-cta:focus-visible {
  background-color: var(--sm-cta-bg);
  color: var(--sm-cta-fg);
  opacity: 0.92;
}

.sm-tag {
  background-color: var(--sm-tag-bg);
  color: var(--sm-tag-fg);
  font-size: 12px;
  font-weight: 500;
  padding: 6px 11px;
  cursor: pointer;
  border: none;
}
.sm-tag:hover {
  background-color: var(--sm-tag-hover-bg);
  color: var(--sm-tag-fg);
}
.sm-tag.sm-tag-active {
  background-color: var(--bs-primary);
  color: var(--bs-white);
}
.sm-tag.sm-tag-active:hover {
  background-color: var(--sm-accent-hover);
  color: var(--bs-white);
}

.sm-snippet-body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  overflow-x: auto;
  font-family: inherit;
}

.sm-loading-screen,
.sm-signin-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sm-signin-wrap {
  width: 100%;
  max-width: 440px;
}
.sm-signin-card {
  padding: 34px !important;
  border-radius: 22px;
  box-shadow: 0 12px 36px rgba(32, 33, 36, 0.1) !important;
}
.sm-signin-title {
  margin: 12px 0 0;
  color: var(--bs-body-color);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  letter-spacing: -0.025em;
}
.sm-mode-toggle {
  z-index: 2;
  border-radius: 999px;
  background: var(--sm-surface);
}

.sm-app-layout {
  min-height: calc(100vh - 118px);
}
.sm-workspace {
  min-width: 0;
  padding: 30px clamp(18px, 3vw, 44px) 56px;
}
.sm-workspace-inner {
  max-width: 1440px;
  margin: 0 auto;
}
.sm-workspace-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
  margin: 0 0 24px;
}
.sm-eyebrow {
  color: var(--sm-accent-text);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
}
.sm-sort-select {
  width: auto;
  color: var(--bs-body-color);
  font-size: 12px;
}
.sm-note-count {
  color: var(--bs-secondary-color);
  font-size: 13px;
}

@media (max-width: 767.98px) {
  .sm-app-layout {
    min-height: calc(100vh - 152px);
  }
  .sm-workspace {
    padding: 22px 16px 40px;
  }
  .sm-workspace-heading {
    margin-bottom: 18px;
  }
}

@media (max-width: 575.98px) {
  .sm-signin-card {
    padding: 26px 21px !important;
  }
  .sm-signin-title {
    font-size: 20px;
  }
}
</style>
