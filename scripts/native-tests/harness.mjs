// Shared runner for the host-compiled native tests in this folder. Each
// scripts/*.native.test.mjs file calls defineNativeTest() for one .cpp here.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = fileURLToPath(new URL('../../src', import.meta.url));

function findCompiler() {
  const candidates = [process.env.CXX, 'g++', 'clang++'].filter(Boolean);
  return candidates.find((compiler) => spawnSync(compiler, ['--version'], { stdio: 'ignore' }).status === 0);
}

const compiler = findCompiler();

/**
 * Compiles scripts/native-tests/<name>.cpp against src/ with warnings as
 * errors, runs it, and expects "<name>: ok" on stdout.
 *
 * `prepare(workDir)` may write generated headers into the temporary build
 * folder, which is on the include path (for tables shared with the view).
 */
export function defineNativeTest(title, name, { prepare } = {}) {
  const testSource = fileURLToPath(new URL(`./${name}.cpp`, import.meta.url));

  test(title, { skip: compiler ? false : 'no host C++ compiler (set CXX, or install g++/clang++)' }, () => {
    const workDir = mkdtempSync(join(tmpdir(), `tw-${name}-`));
    try {
      prepare?.(workDir);
      const binary = join(workDir, process.platform === 'win32' ? `${name}.exe` : name);
      // On Windows a MinGW binary loads libstdc++/winpthread DLLs from PATH, and Git Bash puts
      // its own older copies first, so tests that start threads failed to load (0xC0000139).
      // A static link carries the runtime the compiler built against.
      const platformFlags = process.platform === 'win32' ? ['-static'] : [];
      const build = spawnSync(
        compiler,
        ['-std=c++20', '-O1', '-Wall', '-Wextra', '-Werror', ...platformFlags, `-I${srcDir}`, `-I${workDir}`, testSource, '-o', binary],
        { encoding: 'utf8' },
      );
      assert.equal(build.status, 0, `compile failed:\n${build.stdout}${build.stderr}`);

      const run = spawnSync(binary, [], { encoding: 'utf8' });
      assert.equal(run.signal, null, `test binary crashed with ${run.signal}:\n${run.stderr}`);
      assert.equal(run.status, 0, `test binary failed:\n${run.stdout}${run.stderr}`);
      assert.match(run.stdout, new RegExp(`${name}: ok`));
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });
}
