import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineNativeTest } from './native-tests/harness.mjs';

const vectors = JSON.parse(readFileSync(new URL('./native-tests/settings-sync-vectors.json', import.meta.url), 'utf8'));

function observation(value) {
  if (value === null) return 'std::nullopt';
  if (value.kind === 'missing') return 'Missing{}';
  if (value.kind === 'bytes') return `Bytes{${JSON.stringify(value.raw)}}`;
  return `NotSendable{${value.size}, ${value.hash}}`;
}

function writeVectors(workDir) {
  const optional = value => value ?? 'std::nullopt';
  const writeRecord = value => value ? `WriteRecord{${value.rev}, Result::${value.result}}` : 'std::nullopt';
  const notices = vectors.notice.map(({ label, known, observed, action }) =>
    `    {${JSON.stringify(label)}, ${observation(known)}, ${observation(observed)}, NoticeAction::${action}},`);
  const reads = vectors.read.map(({ request, writeOutstanding, action }) =>
    `    {ReadRequest::${request}, ${writeOutstanding}, ReadAction::${action}},`);
  const writes = vectors.write.map(({ label, gen, known, observed, lastWrite, lastCommit, baseGen, rev, payload, action }) =>
    `    {${JSON.stringify(label)}, {${gen}, ${observation(known)}, false, ${writeRecord(lastWrite)}, ${optional(lastCommit)}}, ${observation(observed)}, ${baseGen}, ${rev}, ${JSON.stringify(payload)}, WriteAction::${action}},`);
  const failures = vectors.failure.map(({ label, gen, lastWrite, lastCommit, baseGen, rev, expected }) =>
    `    {${JSON.stringify(label)}, {${gen}, std::nullopt, false, ${writeRecord(lastWrite)}, ${optional(lastCommit)}}, ${baseGen}, ${rev}, ${writeRecord(expected)}},`);
  const revisions = vectors.revision.map(({ payload, expected }) =>
    `    {${JSON.stringify(payload)}, ${optional(expected)}},`);
  writeFileSync(join(workDir, 'settings_sync_vectors.inc'), [
    'const NoticeVector notices[] = {', ...notices, '};',
    'const ReadVector reads[] = {', ...reads, '};',
    'const WriteVector writes[] = {', ...writes, '};', '',
    'const FailureVector failures[] = {', ...failures, '};', '',
    'const RevisionVector revisions[] = {', ...revisions, '};', '',
  ].join('\n'));
}

defineNativeTest('N, S, R and W match the shared settings vectors', 'settings_sync_test', { prepare: writeVectors });
