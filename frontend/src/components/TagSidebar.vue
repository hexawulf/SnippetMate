<script setup>
import { computed } from 'vue'

const props = defineProps({
  tags: { type: /** @type {import('vue').PropType<string[]>} */ (Array), required: true },
  active: { type: String, required: true },
  sources: { type: Array, default: () => [] },
  activeSource: { type: String, default: '' },
  snippetCount: { type: Number, required: true }
})
const emit = defineEmits(['select', 'select-source'])

const sourceList = computed(
  () => /** @type {Array<{ publication: string, count: number }>} */ (props.sources)
)

function clearAllFilters() {
  emit('select', '')
  emit('select-source', '')
}
</script>

<template>
  <div class="sm-mobile-filters d-md-none" aria-label="Snippet filters">
    <button
      type="button"
      class="sm-filter-chip"
      :class="{ 'is-active': !active && !activeSource }"
      :aria-pressed="!active && !activeSource"
      @click="clearAllFilters"
    >
      All notes
    </button>
    <button
      v-for="source in sourceList"
      :key="source.publication"
      type="button"
      class="sm-filter-chip"
      :class="{ 'is-active': activeSource === source.publication }"
      :aria-pressed="activeSource === source.publication"
      @click="$emit('select-source', source.publication)"
    >
      {{ source.publication }} ({{ source.count }})
    </button>
    <button
      v-for="tag in tags"
      :key="tag"
      type="button"
      class="sm-filter-chip"
      :class="{ 'is-active': active === tag }"
      :aria-pressed="active === tag"
      @click="$emit('select', tag)"
    >
      {{ tag }}
    </button>
  </div>

  <aside class="sm-sidebar d-none d-md-flex">
    <div class="sm-sidebar-section">
      <p class="sm-sidebar-label">LIBRARY</p>
      <button
        type="button"
        class="sm-sidebar-link"
        :class="{ 'is-active': !active && !activeSource }"
        :aria-pressed="!active && !activeSource"
        @click="clearAllFilters"
      >
        <i class="bi bi-lightbulb" aria-hidden="true"></i><span>All notes</span
        ><span class="sm-sidebar-count">{{ snippetCount }}</span>
      </button>
    </div>

    <div v-if="sources.length" class="sm-sidebar-section">
      <p class="sm-sidebar-label">SOURCES</p>
      <button
        v-for="source in sourceList"
        :key="source.publication"
        type="button"
        class="sm-sidebar-link"
        :class="{ 'is-active': activeSource === source.publication }"
        :aria-pressed="activeSource === source.publication"
        @click="$emit('select-source', source.publication)"
      >
        <i class="bi bi-newspaper" aria-hidden="true"></i
        ><span class="sm-sidebar-tag-name">{{ source.publication }}</span
        ><span class="sm-sidebar-count">{{ source.count }}</span>
      </button>
    </div>

    <div class="sm-sidebar-section">
      <p class="sm-sidebar-label">LABELS</p>
      <p v-if="!tags.length" class="sm-sidebar-empty">Tags will appear here</p>
      <button
        v-for="tag in tags"
        :key="tag"
        type="button"
        class="sm-sidebar-link"
        :class="{ 'is-active': active === tag }"
        :aria-pressed="active === tag"
        @click="$emit('select', tag)"
      >
        <i class="bi bi-tag" aria-hidden="true"></i
        ><span class="sm-sidebar-tag-name">{{ tag }}</span>
      </button>
    </div>

    <a
      href="https://github.com/hexawulf/SnippetMate"
      target="_blank"
      rel="noopener noreferrer"
      class="sm-sidebar-github"
      aria-label="View SnippetMate on GitHub"
    >
      <i class="bi bi-github" aria-hidden="true"></i><span>SnippetMate on GitHub</span>
    </a>
  </aside>
</template>

<style scoped>
.sm-sidebar {
  width: 248px;
  flex: 0 0 248px;
  flex-direction: column;
  gap: 24px;
  padding: 26px 12px 20px 0;
  background: var(--sm-sidebar-bg);
}
.sm-sidebar-section {
  display: grid;
  gap: 3px;
}
.sm-sidebar-label {
  margin: 0 0 5px 20px;
  color: var(--bs-secondary-color);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.sm-sidebar-link {
  display: flex;
  align-items: center;
  gap: 15px;
  min-height: 42px;
  width: 100%;
  padding: 0 18px 0 22px;
  border: 0;
  border-radius: 0 24px 24px 0;
  background: transparent;
  color: var(--bs-body-color);
  text-align: left;
  font-size: 13px;
}
.sm-sidebar-link i {
  width: 17px;
  color: var(--bs-secondary-color);
  font-size: 16px;
}
.sm-sidebar-link:hover {
  background: var(--bs-tertiary-bg);
}
.sm-sidebar-link.is-active {
  background: var(--sm-tag-bg);
  color: var(--sm-tag-fg);
  font-weight: 600;
}
.sm-sidebar-link.is-active i {
  color: var(--sm-accent-text);
}
.sm-sidebar-count {
  margin-left: auto;
  color: var(--bs-secondary-color);
  font-size: 11px;
}
.sm-sidebar-tag-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sm-sidebar-empty {
  margin: 2px 0 0 22px;
  color: var(--bs-secondary-color);
  font-size: 12px;
}
.sm-sidebar-github {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: auto 12px 0 22px;
  padding-top: 16px;
  border-top: 1px solid var(--bs-border-color);
  color: var(--bs-secondary-color);
  font-size: 12px;
  text-decoration: none;
}
.sm-sidebar-github:hover {
  color: var(--sm-accent-text);
}
.sm-mobile-filters {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 16px 14px;
  background: var(--sm-header-bg);
  scrollbar-width: thin;
}
.sm-filter-chip {
  flex: 0 0 auto;
  padding: 7px 13px;
  border: 1px solid var(--bs-border-color);
  border-radius: 999px;
  background: transparent;
  color: var(--bs-body-color);
  font-size: 12px;
}
.sm-filter-chip.is-active {
  border-color: transparent;
  background: var(--sm-tag-bg);
  color: var(--sm-tag-fg);
  font-weight: 600;
}
</style>
