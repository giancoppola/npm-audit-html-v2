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
      'dist-test/**',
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
        // Both projects, so test/ is type-checked too — tsconfig.json alone
        // covers only src/ and the rules would fail on anything else.
        project: ['./tsconfig.json', './tsconfig.test.json'],
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      // TypeScript resolves identifiers itself; leaving this on just duplicates
      // the compiler's job and misfires on ambient types.
      'no-undef': 'off'
    }
  },

  {
    files: ['test/**/*.ts'],
    rules: {
      // node:test's `test()` returns a promise that the runner owns. Awaiting
      // it at the top level is not the idiom and would serialise the suite.
      '@typescript-eslint/no-floating-promises': 'off'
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
