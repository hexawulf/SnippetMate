<script setup>
defineProps({
  modelValue: { type: String, required: true }
})
const emit = defineEmits(['update:modelValue'])

/** @param {Event} event */
function onInput(event) {
  const target = /** @type {HTMLInputElement} */ (event.target)
  emit('update:modelValue', target.value)
}
</script>

<template>
  <div class="sm-search-strip">
    <div class="sm-search-wrap">
      <i class="bi bi-search sm-search-icon" aria-hidden="true"></i>
      <input
        type="search"
        class="form-control sm-search-input"
        aria-label="Search snippets"
        placeholder="Search titles and content"
        :value="modelValue"
        @input="onInput"
      />
    </div>
  </div>
</template>

<style scoped>
.sm-search-strip {
  padding: 18px 20px 8px;
  background: var(--sm-header-bg);
}
.sm-search-wrap {
  position: relative;
  max-width: 720px;
  margin: 0 auto;
}
.sm-search-input {
  height: 50px;
  padding: 0 48px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
  box-shadow: 0 1px 3px rgba(60, 64, 67, 0.12);
}
.sm-search-input::placeholder {
  color: var(--bs-secondary-color);
  opacity: 0.9;
}
.sm-search-input:focus {
  border-color: var(--bs-border-color);
  background: var(--sm-surface);
  box-shadow: 0 2px 7px rgba(60, 64, 67, 0.2);
}
.sm-search-icon {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 18px;
  z-index: 2;
  color: var(--bs-secondary-color);
  transform: translateY(-50%);
}
@media (max-width: 575.98px) {
  .sm-search-strip {
    padding: 12px 14px 8px;
  }
  .sm-search-input {
    height: 46px;
  }
}
</style>
