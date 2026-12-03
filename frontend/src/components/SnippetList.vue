<script setup>
import SnippetCard from './SnippetCard.vue'

defineProps({
  snippets: { type: Array, required: true },
  filtered: { type: Boolean, default: false }
})
const emit = defineEmits(['edit', 'delete', 'select-tag'])
</script>

<template>
  <div v-if="snippets.length" class="sm-note-grid">
    <SnippetCard
      v-for="snippet in snippets"
      :key="snippet.id"
      :snippet="snippet"
      @edit="emit('edit', $event)"
      @delete="emit('delete', $event)"
      @select-tag="emit('select-tag', $event)"
    />
  </div>

  <section v-else class="sm-empty-state" aria-live="polite">
    <span class="sm-empty-icon"
      ><i :class="filtered ? 'bi bi-search' : 'bi bi-lightbulb'" aria-hidden="true"></i
    ></span>
    <h2>{{ filtered ? 'No snippets found' : 'Your notes live here' }}</h2>
    <p>
      {{
        filtered
          ? 'Try another search or choose a different label.'
          : 'Save a thought, a useful piece of code, or something you want to find later.'
      }}
    </p>
  </section>
</template>

<style scoped>
.sm-note-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  align-items: start;
  gap: 16px;
}
.sm-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 440px;
  margin: clamp(44px, 9vh, 96px) auto 0;
  padding: 24px;
  color: var(--bs-secondary-color);
  text-align: center;
}
.sm-empty-icon {
  display: grid;
  width: 92px;
  height: 92px;
  place-items: center;
  margin-bottom: 22px;
  border: 1px solid var(--bs-border-color);
  border-radius: 50%;
  color: var(--sm-accent-text);
  font-size: 36px;
}
.sm-empty-state h2 {
  margin-bottom: 8px;
  color: var(--bs-body-color);
  font-size: 19px;
  font-weight: 500;
}
.sm-empty-state p {
  max-width: 360px;
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
}
</style>
