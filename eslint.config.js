import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['.claude/', 'node_modules/'] },
  js.configs.recommended,
  { files: ['*.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/*.js', 'eslint.config.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
