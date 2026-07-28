import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

// `.mjs` rather than `.js` so this file is unambiguously ESM regardless of the
// package `type` field.
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      '.tmp-test/**',
      'node_modules/**',
      'test/fixtures/**',
      'coverage/**'
    ]
  },

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,

  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      // TypeScript resolves identifiers itself; leaving this on just duplicates
      // the compiler's job and misfires on ambient types.
      'no-undef': 'off'
    }
  },

  // Config files are plain JS and are not part of any tsconfig, so the
  // type-aware rules have nothing to work with.
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: globals.node },
    extends: [tseslint.configs.disableTypeChecked]
  },

  // Must stay last: turns off everything that would fight Prettier.
  prettier
)
