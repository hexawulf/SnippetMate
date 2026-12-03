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

          <p>
            SnippetMate is a single-page web app for capturing short text and code snippets from the
            web — including AI prompts and responses. Tag them, then find them again by title, tag,
            or full-text search.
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
            <li>Capture text &amp; code snippets</li>
            <li>Organize with tags and search across title &amp; content</li>
            <li>Server-side URL title fetching</li>
            <li>Markdown export and JSON backup import / export</li>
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
