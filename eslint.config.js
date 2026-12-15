const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'tools/tiles-pipeline/data/*', 'tools/tiles-pipeline/out/*'],
  },
]);
