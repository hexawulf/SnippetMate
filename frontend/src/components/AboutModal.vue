<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import Modal from 'bootstrap/js/dist/modal'
import pkg from '../../package.json'
import { BOOKMARKLET } from '../utils/prefill.js'

const emit = defineEmits(['closed'])

const modalEl = ref(/** @type {HTMLElement | null} */ (null))
/** @type {import('bootstrap/js/dist/modal').default | null} */
let modal = null

const version = pkg.version

onMounted(() => {
  if (!modalEl.value) return
  modal = new Modal(modalEl.value)
  modalEl.value.addEventListener('hidden.bs.modal', onHidden)
})

onBeforeUnmount(() => {
  if (modalEl.value) {
    modalEl.value.removeEventListener('hidden.bs.modal', onHidden)
  }
  modal?.dispose()
})

function onHidden() {
  emit('closed')
}

function open() {
  modal.show()
}

defineExpose({ open })
</script>

<template>
  <div
    ref="modalEl"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="aboutModalTitle"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 id="aboutModalTitle" class="modal-title">About SnippetMate</h5>
          <button
            type="button"
            class="btn-close"
            data-bs-dismiss="modal"
            aria-label="Close"
          ></button>
        </div>
        <div class="modal-body">
          <p class="lead mb-1">Paste it. Tag it. Find it.</p>
          <p v-if="version" class="text-muted small mb-3">SnippetMate v{{ version }}</p>

          <div v-if="version === '4.0.1'" class="mb-3">
            <h6>What's new in v4.0</h6>
            <ul class="small mb-0">
              <li>4.0.1: security updates for the database driver and the HTTP client</li>
              <li>Clip passages from online news: bookmarklet or Android "Share → SnippetMate"</li>
              <li>
                Publication, author and article date on every clip (fetched from the page head)
              </li>
              <li>Your note per clip; quote + citation on the card; Markdown quote export</li>
              <li>Sources facet, article-date sort, "same article" clips</li>
              <li>Try the no-login demo from the home page</li>
            </ul>
          </div>

          <p>
            SnippetMate is a single-page web app for clipping passages while you read online news.
            Keep the excerpt, add your own note, and remember where it came from — publication,
            author, date and link — then find it again by source, topic or words. It never fetches
            or stores article bodies; only the page head is read, through an SSRF guard. For code
            snippets, use
            <a href="https://codepatchwork.com" target="_blank" rel="noopener noreferrer"
              >CodePatchwork</a
            >.
          </p>

          <h6>Capture from any page</h6>
          <p class="small">
            <a
              :href="BOOKMARKLET"
              class="sm-bookmarklet-link"
              title="Drag this to your bookmarks bar"
              >Save to SnippetMate</a
            >
            — drag the link to your bookmarks bar and click it while reading: the selected passage,
            the title and the link are prefilled (you still press Save). On Android, "Share →
            SnippetMate" works too (Web Share Target). On iOS, use the bookmarklet in Safari.
          </p>

          <h6>Key Features</h6>
          <ul>
            <li>Capture a passage from any page (bookmarklet or Android Share → SnippetMate)</li>
            <li>Article details from the page head: publication, author, date</li>
            <li>Your note on every clip; quote + citation on the card</li>
            <li>Search, tag and source filters; sort by saved or article date</li>
            <li>Markdown export (quote + citation) and JSON backup import / export</li>
            <li>Google sign-in with per-user isolation</li>
            <li>Light and dark themes</li>
          </ul>

          <h6>Tech Stack</h6>
          <p>Vue 3 · Vite · Bootstrap 5 · Express · MySQL 8 · Firebase Auth</p>

          <h6>Developer</h6>
          <p>
            Erling Wulf Weinreich (0xWulf) ·
            <a href="mailto:dev@0xwulf.dev">dev@0xwulf.dev</a>
          </p>

          <h6>GitHub Repo</h6>
          <p class="mb-0">
            <a
              href="https://github.com/hexawulf/SnippetMate"
              target="_blank"
              rel="noopener noreferrer"
              >github.com/hexawulf/SnippetMate</a
            >
          </p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sm-bookmarklet-link {
  font-weight: 600;
  color: var(--sm-accent-text);
}
</style>
