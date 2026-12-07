import { defineNativeTest } from './native-tests/harness.mjs';

defineNativeTest(
  'stats JSON writer keeps each current value, maximum, and playtime in its own field',
  'stats_json_writer_test',
);
