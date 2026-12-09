import { defineNativeTest } from './native-tests/harness.mjs';

defineNativeTest('async settings writer survives exceptions and coalesces gameLoad reads', 'settings_writer_test');
