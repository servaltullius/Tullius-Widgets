import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'e2e-dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // The browser engine in Prisma UI draws these differently and no browser test shows it.
      'no-restricted-syntax': ['error', {
        selector: "JSXAttribute[name.name='strokeDasharray']",
        message: 'Prisma UI keeps the dash for the strokes it draws afterwards, in other SVGs too. Draw separate segments.',
      }, {
        selector: 'JSXAttribute[name.name=/^(stroke|fill)Opacity$/]',
        message: 'Prisma UI ignores this attribute. Use opacity or a colour with alpha.',
      }],
    },
  },
  {
    // Browser tests run in Node and hand callbacks to the page, so both sets of globals apply.
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
])
