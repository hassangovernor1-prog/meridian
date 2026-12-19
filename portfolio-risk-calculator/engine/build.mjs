#!/usr/bin/env node
// Builds and tests the C engine. Uses only Node's standard library, so it
// works the same on Windows, macOS and Linux.
//
//   node engine/build.mjs test   Compile and run the unit tests (gcc)
//   node engine/build.mjs cli    Compile the command-line tool (gcc)
//   node engine/build.mjs wasm   Compile the engine to WebAssembly (Emscripten)
//
// Environment variables:
//   CC     C compiler for native builds (default: gcc)
//   EMCC   Path to emcc. By default the script looks in $EMSDK and ~/emsdk,
//          then falls back to emcc on PATH.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(ENGINE);
const BUILD = join(ENGINE, 'build');
const IS_WINDOWS = process.platform === 'win32';
const EXE = IS_WINDOWS ? '.exe' : '';

const CFLAGS = ['-std=c11', '-Wall', '-Wextra', '-pedantic', '-Werror', '-O2'];

// Every function the browser calls, plus malloc/free for the wrapper.
const WASM_EXPORTS = [
  'malloc',
  'free',
  'pr_status_message',
  'pr_daily_returns',
  'pr_cumulative_returns',
  'pr_mean',
  'pr_sample_variance',
  'pr_sample_stddev',
  'pr_covariance_matrix',
  'pr_correlation_matrix',
  'pr_validate_weights',
  'pr_normalize_weights',
  'pr_portfolio_returns',
  'pr_portfolio_variance',
  'pr_annualized_mean_return',
  'pr_annualized_volatility',
  'pr_sharpe_ratio',
  'pr_concentration',
];
const WASM_OUT = join(ROOT, 'frontend', 'src', 'engine', 'generated', 'pr_engine.mjs');

const engineSources = () =>
  readdirSync(join(ENGINE, 'src'))
    .filter((f) => f.endsWith('.c'))
    .sort()
    .map((f) => join(ENGINE, 'src', f));

function quote(arg) {
  return /[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg;
}

function run(command, args, { useShell = false } = {}) {
  console.log(`> ${[command, ...args].map((a) => relative(ROOT, a) || a).join(' ')}`);
  // Windows can only start .bat/.cmd files (such as emcc.bat) through a shell.
  const result = useShell
    ? spawnSync([command, ...args].map(quote).join(' '), { stdio: 'inherit', shell: true })
    : spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function compileNative(name, extraSources) {
  mkdirSync(BUILD, { recursive: true });
  const output = join(BUILD, name + EXE);
  const cc = process.env.CC || 'gcc';
  run(cc, [...CFLAGS, '-I', join(ENGINE, 'include'), ...engineSources(), ...extraSources, '-lm', '-o', output]);
  return output;
}

function findEmcc() {
  if (process.env.EMCC) return process.env.EMCC;
  // Newer Emscripten releases ship emcc.exe on Windows; older ones ship emcc.bat.
  const names = IS_WINDOWS ? ['emcc.exe', 'emcc.bat'] : ['emcc'];
  const sdkDirs = [process.env.EMSDK, join(homedir(), 'emsdk')].filter(Boolean);
  for (const dir of sdkDirs) {
    for (const file of names) {
      const candidate = join(dir, 'upstream', 'emscripten', file);
      if (existsSync(candidate)) return candidate;
    }
  }
  return 'emcc'; // Fall back to PATH
}

const targets = {
  test() {
    const exe = compileNative('test_engine', [
      '-I', join(ENGINE, 'tests'),
      join(ENGINE, 'tests', 'test_engine.c'),
    ]);
    run(exe, []);
  },

  cli() {
    compileNative('risk_cli', [
      '-I', join(ENGINE, 'tools'),
      join(ENGINE, 'tools', 'csv.c'),
      join(ENGINE, 'tools', 'risk_cli.c'),
    ]);
  },

  wasm() {
    mkdirSync(dirname(WASM_OUT), { recursive: true });
    const emcc = findEmcc();
    run(emcc, [
      ...CFLAGS,
      '-I', join(ENGINE, 'include'),
      ...engineSources(),
      '-o', WASM_OUT,
      '-sMODULARIZE=1',
      '-sEXPORT_ES6=1',
      '-sEXPORT_NAME=createRiskEngine',
      '-sSINGLE_FILE=1',
      '-sENVIRONMENT=web,node',
      '-sFILESYSTEM=0',
      '-sALLOW_MEMORY_GROWTH=1',
      `-sEXPORTED_FUNCTIONS=${WASM_EXPORTS.map((f) => '_' + f).join(',')}`,
      '-sEXPORTED_RUNTIME_METHODS=HEAPF64,UTF8ToString',
    ], { useShell: IS_WINDOWS && /\.(bat|cmd)$/i.test(emcc) });
    console.log(`Wrote ${relative(ROOT, WASM_OUT)}`);
  },
};

const name = process.argv[2];
if (!targets[name]) {
  console.error('Usage: node engine/build.mjs <test|cli|wasm>');
  process.exit(2);
}
targets[name]();
