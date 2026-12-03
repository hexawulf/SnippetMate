<script setup>
import { computed } from 'vue'
import {
  snippetToMarkdown,
  snippetToMarkdownQuote,
  snippetToCitation,
  generateFilename,
  downloadFile,
  citationLine,
  formatDate
} from '../utils/markdown.js'
import { isHttpUrl } from '../utils/safety.js'
import { fireDialog } from '../utils/swal.js'

const props = defineProps({
  snippet: { type: Object, required: true }
})
const emit = defineEmits(['edit', 'delete', 'select-tag', 'select-url'])

const formattedDate = computed(() => {
  if (!props.snippet.created_at) return ''
  const d = new Date(props.snippet.created_at)
  return Number.isNaN(d.getTime())
    ? props.snippet.created_at
    : d.toISOString().slice(0, 16).replace('T', ' ')
})

// "— Publication · Author · 2026-11-30" (only the parts that exist).
const citation = computed(() => citationLine(props.snippet))
const publishedDate = computed(() => formatDate(props.snippet.published_at))

async function confirmDelete() {
  const result = await fireDialog({
    title: 'Delete snippet?',
    text: 'This cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel',
    reverseButtons: true
  })
  if (result.isConfirmed) emit('delete', props.snippet.id)
}

function downloadMd() {
  const md = snippetToMarkdown(props.snippet)
  const filename = generateFilename(props.snippet)
  downloadFile(md, filename)
}

// Clipboard only — no server call. Fallback for non-secure contexts.
async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  fireDialog('Copied', label, 'success')
}

function copyMarkdownQuote() {
  return copyText(snippetToMarkdownQuote(props.snippet), 'Markdown quote copied to the clipboard.')
}

function copyCitation() {
  return copyText(snippetToCitation(props.snippet), 'Citation copied to the clipboard.')
}

// Opens the Wayback Machine for the source URL; no server call, only the
// archive.org URL is ever opened.
function waybackUrl() {
  return `https://web.archive.org/web/*/${props.snippet.source_url}`
}
</script>

<template>
  <article class="card sm-note-card">
    <div class="sm-note-heading">
      <div class="sm-note-title-wrap">
        <h2 class="sm-note-title">{{ snippet.title || 'Untitled snippet' }}</h2>
        <p v-if="citation" class="sm-note-citation">{{ citation }}</p>
        <a
          v-if="isHttpUrl(snippet.source_url)"
          :href="snippet.source_url"
          target="_blank"
          rel="noopener noreferrer"
          class="sm-note-source"
          >{{ snippet.source_url }}</a
        >
        <span v-else-if="snippet.source_url" class="sm-note-source">{{ snippet.source_url }}</span>
      </div>
      <div class="sm-note-actions" aria-label="Snippet actions">
        <button
          type="button"
          class="sm-icon-action"
          aria-label="Download Markdown"
          title="Download Markdown"
          @click="downloadMd"
        >
          <i class="bi bi-download" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          class="sm-icon-action"
          aria-label="Copy as Markdown quote"
          title="Copy as Markdown quote"
          @click="copyMarkdownQuote"
        >
          <i class="bi bi-quote" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          class="sm-icon-action"
          aria-label="Copy citation"
          title="Copy citation"
          @click="copyCitation"
        >
          <i class="bi bi-clipboard" aria-hidden="true"></i>
        </button>
        <a
          v-if="isHttpUrl(snippet.source_url)"
          :href="waybackUrl()"
          target="_blank"
          rel="noopener noreferrer"
          class="sm-icon-action"
          aria-label="Open in the Wayback Machine"
          title="Wayback Machine"
        >
          <i class="bi bi-archive" aria-hidden="true"></i>
        </a>
        <button
          type="button"
          class="sm-icon-action"
          aria-label="Edit snippet"
          title="Edit snippet"
          @click="emit('edit', snippet)"
        >
          <i class="bi bi-pencil" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          class="sm-icon-action sm-delete-action"
          aria-label="Delete snippet"
          title="Delete snippet"
          @click="confirmDelete"
        >
          <i class="bi bi-trash3" aria-hidden="true"></i>
        </button>
      </div>
    </div>

    <div class="sm-note-content">
      <blockquote class="sm-quote" tabindex="0">{{ snippet.content }}</blockquote>
    </div>

    <div v-if="snippet.note" class="sm-note-note">
      <span class="sm-note-note-label">Note</span>
      <p class="sm-note-note-text">{{ snippet.note }}</p>
    </div>

    <div class="sm-note-footer">
      <div v-if="snippet.tags?.length" class="d-flex flex-wrap gap-1">
        <button
          v-for="tag in snippet.tags"
          :key="tag"
          type="button"
          class="badge rounded-pill sm-tag"
          :aria-label="`Filter by ${tag}`"
          @click="emit('select-tag', tag)"
        >
          {{ tag }}
        </button>
      </div>
      <button
        v-if="isHttpUrl(snippet.source_url)"
        type="button"
        class="sm-same-article"
        :aria-label="`same article — more clips from this article`"
        title="More clips from this article"
        @click="emit('select-url', snippet.source_url)"
      >
        <i class="bi bi-collection" aria-hidden="true"></i> same article
      </button>
      <span v-if="formattedDate" class="sm-note-date">
        {{ publishedDate ? `Published ${publishedDate} · ` : '' }}Saved {{ formattedDate }}
      </span>
    </div>
  </article>
</template>

<style scoped>
.sm-note-card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--bs-border-color);
  border-radius: 14px;
  background: var(--sm-surface);
  box-shadow: 0 1px 2px rgba(60, 64, 67, 0.12);
  transition:
    box-shadow 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;
}
.sm-note-card:hover {
  border-color: rgba(13, 148, 136, 0.48);
  box-shadow: 0 4px 12px rgba(60, 64, 67, 0.16);
  transform: translateY(-1px);
}
.sm-note-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 17px 17px 4px;
}
.sm-note-title-wrap {
  min-width: 0;
}
.sm-note-title {
  margin: 0;
  color: var(--bs-body-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.sm-note-source {
  display: block;
  max-width: 100%;
  overflow: hidden;
  margin-top: 3px;
  color: var(--bs-secondary-color);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sm-note-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  margin: -5px -7px 0 0;
  opacity: 0.45;
  transition: opacity 0.16s ease;
}
.sm-note-card:hover .sm-note-actions,
.sm-note-card:focus-within .sm-note-actions {
  opacity: 1;
}
.sm-icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--bs-secondary-color);
}
.sm-icon-action:hover,
.sm-icon-action:focus-visible {
  background: var(--bs-tertiary-bg);
  color: var(--sm-accent-text);
}
.sm-delete-action:hover {
  color: var(--sm-outline-danger);
}
.sm-note-content {
  padding: 8px 17px 12px;
}
.sm-quote {
  max-height: 280px;
  margin: 0;
  padding: 2px 0 2px 12px;
  overflow: auto;
  border-left: 3px solid rgba(13, 148, 136, 0.45);
  color: var(--bs-body-color);
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sm-note-citation {
  margin: 3px 0 0;
  color: var(--sm-accent-text);
  font-size: 11px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.sm-note-note {
  margin: 0 17px 12px;
  padding: 8px 12px;
  border: 1px dashed var(--bs-border-color);
  border-radius: 8px;
  background: var(--bs-tertiary-bg);
}
.sm-note-note-label {
  display: block;
  color: var(--sm-accent-text);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.sm-note-note-text {
  margin: 2px 0 0;
  color: var(--bs-body-color);
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sm-note-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 17px 14px;
}
.sm-same-article {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--sm-accent-text);
  font-size: 10px;
  font-weight: 600;
}
.sm-same-article:hover {
  text-decoration: underline;
}
.sm-note-date {
  color: var(--bs-secondary-color);
  font-size: 10px;
}
@media (prefers-reduced-motion: reduce) {
  .sm-note-card,
  .sm-note-actions {
    transition: none;
  }
}
@media (hover: none) {
  .sm-note-actions {
    opacity: 1;
  }
}
</style>
