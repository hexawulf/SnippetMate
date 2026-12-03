import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

// ESLint flat config for the Vue 3 + Vite frontend.
export default [
  {
    ignores: ['node_modules/**', 'dist/**', 'coverage/**']
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    // Node-side config and E2E test files.
    files: ['playwright.config.js', 'vite.config.js', 'e2e/**/*.js'],
    languageOptions: {
      globals: { ...globals.node }
    }
  },
  {
    languageOptions: {
      globals: { ...globals.browser }
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'vue/multi-word-component-names': 'off',
      // Formatting rules are owned by Prettier (format:check gate); ESLint must not fight it.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/attributes-order': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/first-attribute-linebreak': 'off',
      'vue/html-indent': 'off',
      'vue/html-quotes': 'off',
      'vue/attribute-hyphenation': 'off'
    }
  }
]
