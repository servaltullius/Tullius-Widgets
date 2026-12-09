import test from 'node:test';
import { defineNativeTest } from './native-tests/harness.mjs';

const title = 'self-test storage entry points produce zero filesystem access events';
if (process.platform === 'linux') {
  defineNativeTest(title, 'settings_selftest_storage_test');
} else {
  test(title, { skip: 'requires Linux inotify' }, () => {});
}
