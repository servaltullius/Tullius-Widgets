import { defineNativeTest } from './native-tests/harness.mjs';

defineNativeTest('settings writes respect disk revisions and exact replay bytes', 'settings_revision_test');
