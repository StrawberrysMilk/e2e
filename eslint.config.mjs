import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default tseslint.config(
  {
    ignores: ['node_modules/**', 'reports/**', '.auth/**', 'allure-results/**', 'allure-report/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['apps/**/*.spec.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/expect-expect': [
        'warn',
        {
          assertFunctionNames: ['expect', 'expectLoaded', 'expectAuthenticated', 'expectCoreWidgetsVisible', 'expectMessage', 'expectFormValidationErrors'],
        },
      ],
      'playwright/no-skipped-test': 'off',
      'playwright/no-conditional-in-test': 'warn',
      'playwright/no-conditional-expect': 'warn',
    },
  },
  {
    files: [
      'core/**/*.ts',
      'apps/**/pages/**/*.ts',
      'apps/**/locators/**/*.ts',
      'apps/**/actions/**/*.ts',
      'apps/**/flows/**/*.ts',
    ],
    plugins: { playwright },
    rules: {
      'playwright/no-wait-for-timeout': 'error',
    },
  },
  {
    files: ['core/fixtures/**/*.ts'],
    rules: {
      'no-empty-pattern': 'off',
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  }
);
