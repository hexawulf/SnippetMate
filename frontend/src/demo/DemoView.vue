<script setup>
// Signed-out /demo: the real workspace components on in-browser fixture data,
// read-only. This component must never call the backend API — the E2E suite
// asserts that /demo makes zero /api requests. Create/edit/delete/import show
// a "sign in to save" hint instead.
import { computed, ref } from 'vue'
import SearchBar from '../components/SearchBar.vue'
import TagSidebar from '../components/TagSidebar.vue'
import SnippetList from '../components/SnippetList.vue'
import { DEMO_SNIPPETS, DEMO_SOURCES, DEMO_TAGS } from './fixtures.js'
import { fireDialog } from '../utils/swal.js'

defineProps({
  theme: { type: String, required: true }
})
const emit = defineEmits(['toggle-theme', 'go-home'])

const searchQuery = ref('')
const activeTag = ref('')
const activeSource = ref('')
const activeUrl = ref('')

const snippets = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return DEMO_SNIPPETS.filter((s) => {
    if (activeTag.value && !s.tags.includes(activeTag.value)) return false
    if (activeSource.value && s.publication !== activeSource.value) return false
    if (activeUrl.value && s.source_url !== activeUrl.value) return false
    if (q) {
      const hay =
        `${s.title || ''} ${s.content} ${s.note || ''} ${s.publication || ''} ${s.author || ''} ${(s.tags || []).join(' ')}`.toLowerCase()
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false
    }
    return true
  })
})

const filtered = computed(() =>
  Boolean(searchQuery.value.trim() || activeTag.value || activeSource.value || activeUrl.value)
)

function selectTag(name) {
  activeTag.value = activeTag.value === name ? '' : name
}
function selectSource(name) {
  activeSource.value = activeSource.value === name ? '' : name
  if (activeSource.value) activeUrl.value = ''
}
function selectUrl(url) {
  activeUrl.value = activeUrl.value === url ? '' : url
  if (activeUrl.value) activeSource.value = ''
}

function readOnlyHint() {
  fireDialog(
    'Demo is read-only',
    'Sign in with Google to save, edit and import your own clips.',
    'info'
  )
}

const heading = computed(() => {
  if (activeUrl.value) return 'Clips from one article'
  if (activeSource.value) return activeSource.value
  if (activeTag.value) return activeTag.value
  return 'All clips'
})
</script>

<template>
  <div id="snippetmate-app">
    <nav class="navbar sm-header-bar sm-topbar px-3 px-lg-4 py-2 gap-2">
      <div class="d-flex align-items-center gap-2">
        <span
          class="navbar-brand d-flex align-items-center gap-2 fw-bold mb-0 p-0"
          style="color: var(--sm-header-fg)"
        >
          <span
            class="sm-brand-tile-sm d-inline-flex align-items-center justify-content-center rounded-2 text-white"
          >
            <i class="bi bi-bookmarklet" style="font-size: 0.9rem" aria-hidden="true"></i>
          </span>
          <span class="sm-wordmark">SnippetMate</span>
          <span class="badge rounded-pill text-bg-secondary ms-1">demo</span>
        </span>
      </div>
      <div class="d-flex align-items-center flex-wrap gap-2 ms-auto">
        <button
          type="button"
          class="btn btn-sm sm-nav-cta rounded-pill px-3 text-nowrap"
          @click="readOnlyHint"
        >
          <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>New clip
        </button>
        <button
          type="button"
          class="btn btn-sm sm-nav-btn rounded-pill text-nowrap"
          @click="emit('go-home')"
        >
          <i class="bi bi-google me-1" aria-hidden="true"></i>Sign in
        </button>
        <button
          type="button"
          class="btn btn-sm sm-nav-btn rounded-circle sm-theme-toggle"
          :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          :title="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="emit('toggle-theme')"
        >
          <i :class="theme === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars'" aria-hidden="true"></i>
        </button>
      </div>
    </nav>
    <SearchBar v-model="searchQuery" />

    <div class="d-flex flex-column flex-md-row sm-app-layout">
      <TagSidebar
        :tags="DEMO_TAGS"
        :active="activeTag"
        :sources="DEMO_SOURCES"
        :active-source="activeSource"
        :snippet-count="snippets.length"
        @select="selectTag"
        @select-source="selectSource"
      />
      <main class="sm-workspace flex-grow-1">
        <div class="sm-workspace-inner">
          <div class="sm-workspace-heading">
            <div>
              <p class="sm-eyebrow mb-1">DEMO LIBRARY · FICTIONAL ARTICLES</p>
              <h1 class="h3 mb-0">{{ heading }}</h1>
            </div>
            <span class="sm-note-count"
              >{{ snippets.length }} {{ snippets.length === 1 ? 'clip' : 'clips' }}</span
            >
          </div>
          <SnippetList
            :snippets="snippets"
            :filtered="filtered"
            :show-bookmarklet="false"
            @edit="readOnlyHint"
            @delete="readOnlyHint"
            @select-tag="selectTag"
            @select-url="selectUrl"
          />
        </div>
      </main>
    </div>
  </div>
</template>
