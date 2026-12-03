<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import Modal from 'bootstrap/js/dist/modal'
import api from '../services/api.js'
import { parseTagInput, apiErrorMessage } from '../utils/safety.js'

// The parent passes the save function instead of listening for an event, so
// the form can wait for the result: it closes only after a successful save
// and keeps what was typed (with the error shown) when the save fails.
const props = defineProps({
  saveSnippet: { type: Function, required: true }
})

const modalEl = ref(null)
let modal = null
const emptyForm = () => ({
  title: '',
  content: '',
  note: '',
  source_url: '',
  publication: '',
  author: '',
  published_at: '',
  tags: ''
})
const form = ref(emptyForm())
const editing = ref(false)
const editId = ref(null)
const fetching = ref(false)
const saving = ref(false)
const errorMessage = ref('')

onMounted(() => {
  modal = new Modal(modalEl.value)
})
onBeforeUnmount(() => {
  modal?.dispose()
})

function open(snippet) {
  if (snippet) {
    editing.value = true
    editId.value = snippet.id
    form.value = {
      title: snippet.title || '',
      content: snippet.content,
      note: snippet.note || '',
      source_url: snippet.source_url || '',
      publication: snippet.publication || '',
      author: snippet.author || '',
      published_at: snippet.published_at ? String(snippet.published_at).slice(0, 10) : '',
      tags: (snippet.tags || []).join(', ')
    }
  } else {
    editing.value = false
    editId.value = null
    form.value = emptyForm()
  }
  errorMessage.value = ''
  modal.show()
}

const descriptionHint = ref('')

// Reads only the page <head> server-side (SSRF-guarded); fills the article
// fields. The description is a hint only and is never saved into the passage.
async function fetchMetadataForUrl() {
  if (!form.value.source_url) return
  fetching.value = true
  errorMessage.value = ''
  descriptionHint.value = ''
  try {
    const meta = await api.fetchMetadata(form.value.source_url)
    if (meta.title) form.value.title = meta.title
    if (meta.publication) form.value.publication = meta.publication
    if (meta.author) form.value.author = meta.author
    if (meta.published_at) form.value.published_at = meta.published_at
    if (meta.canonical_url) form.value.source_url = meta.canonical_url
    descriptionHint.value = meta.description_hint || ''
  } catch (err) {
    errorMessage.value = apiErrorMessage(err, 'Could not fetch the article details.')
  } finally {
    fetching.value = false
  }
}

async function save() {
  if (saving.value) return
  if (!form.value.content.trim()) {
    errorMessage.value = 'The snippet is empty.'
    return
  }
  saving.value = true
  errorMessage.value = ''
  try {
    await props.saveSnippet({
      ...form.value,
      tags: parseTagInput(form.value.tags),
      id: editId.value
    })
    modal.hide()
  } catch (err) {
    errorMessage.value = apiErrorMessage(
      err,
      'Could not save the snippet. Nothing was lost; please try again.'
    )
  } finally {
    saving.value = false
  }
}

// Bookmarklet / share-target entry point: prefill only, never auto-save.
// The metadata fetch runs for the URL; the user still presses Save.
function openPrefill(p) {
  editing.value = false
  editId.value = null
  form.value = {
    ...emptyForm(),
    title: p.title || '',
    content: p.quote || '',
    source_url: p.url || ''
  }
  errorMessage.value = ''
  modal.show()
  if (p.url) fetchMetadataForUrl()
}

defineExpose({ open, openPrefill })
</script>

<template>
  <div
    ref="modalEl"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="snippetModalTitle"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <div>
            <p class="sm-modal-eyebrow mb-1">
              {{ editing ? 'REFINE YOUR NOTE' : 'CAPTURE A THOUGHT' }}
            </p>
            <h5 id="snippetModalTitle" class="modal-title">
              {{ editing ? 'Edit snippet' : 'New snippet' }}
            </h5>
          </div>
          <button
            type="button"
            class="btn-close"
            data-bs-dismiss="modal"
            aria-label="Close"
          ></button>
        </div>
        <div class="modal-body">
          <div class="mb-2">
            <label for="snippetTitle" class="form-label small mb-1">Title</label>
            <input
              id="snippetTitle"
              v-model="form.title"
              class="form-control form-control-sm"
              placeholder="Title (optional)"
            />
          </div>
          <div class="mb-2">
            <label for="snippetContent" class="form-label small mb-1">Passage</label>
            <textarea
              id="snippetContent"
              v-model="form.content"
              class="form-control form-control-sm"
              rows="5"
              placeholder="The passage you want to keep..."
              style="resize: vertical"
            ></textarea>
          </div>
          <div class="mb-2">
            <label for="snippetNote" class="form-label small mb-1">Your note</label>
            <textarea
              id="snippetNote"
              v-model="form.note"
              class="form-control form-control-sm"
              rows="2"
              placeholder="Why you kept it, what to do with it (optional)"
              style="resize: vertical"
            ></textarea>
          </div>
          <div class="mb-2">
            <label for="snippetSourceUrl" class="form-label small mb-1">Source URL</label>
            <div class="input-group input-group-sm">
              <input
                id="snippetSourceUrl"
                v-model="form.source_url"
                type="url"
                class="form-control"
                placeholder="https://example.com (optional)"
              />
              <button
                class="btn btn-outline-secondary"
                type="button"
                :disabled="!form.source_url || fetching"
                @click="fetchMetadataForUrl"
              >
                {{ fetching ? 'Fetching…' : 'Fetch details' }}
              </button>
            </div>
            <div v-if="descriptionHint" class="form-text sm-fetch-hint" aria-live="polite">
              {{ descriptionHint }}
            </div>
          </div>
          <div class="row g-2 mb-2">
            <div class="col-sm-6">
              <label for="snippetPublication" class="form-label small mb-1">Publication</label>
              <input
                id="snippetPublication"
                v-model="form.publication"
                class="form-control form-control-sm"
                placeholder="e.g. The Meridian Gazette"
                maxlength="200"
              />
            </div>
            <div class="col-sm-6">
              <label for="snippetAuthor" class="form-label small mb-1">Author</label>
              <input
                id="snippetAuthor"
                v-model="form.author"
                class="form-control form-control-sm"
                placeholder="Author (optional)"
                maxlength="200"
              />
            </div>
          </div>
          <div class="mb-2">
            <label for="snippetPublishedAt" class="form-label small mb-1">Article date</label>
            <input
              id="snippetPublishedAt"
              v-model="form.published_at"
              type="date"
              class="form-control form-control-sm"
            />
          </div>
          <div>
            <label for="snippetTags" class="form-label small mb-1">Tags</label>
            <input
              id="snippetTags"
              v-model="form.tags"
              class="form-control form-control-sm"
              placeholder="Comma-separated, e.g. vue, security"
            />
          </div>
          <div
            v-if="errorMessage"
            class="alert alert-danger py-2 px-3 mt-2 mb-0 small"
            role="alert"
          >
            {{ errorMessage }}
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">
            Cancel
          </button>
          <button type="button" class="btn btn-primary btn-sm" :disabled="saving" @click="save">
            {{ saving ? 'Saving…' : 'Save snippet' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-dialog {
  max-height: calc(100% - 1rem);
}
.modal-content {
  max-height: calc(100vh - 1rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 12px 36px rgba(32, 33, 36, 0.2);
}
.modal-header,
.modal-footer {
  padding: 18px 22px;
}
.modal-body {
  display: grid;
  overflow-y: auto;
  gap: 5px;
  padding: 18px 22px;
}
.modal-title {
  font-size: 18px;
  font-weight: 600;
}
.sm-modal-eyebrow {
  color: var(--sm-accent-text);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.form-control {
  border-radius: 8px;
}
textarea.form-control {
  min-height: 140px;
}
.sm-fetch-hint {
  display: block;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
