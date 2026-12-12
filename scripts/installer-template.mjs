#!/usr/bin/env node
/**
 * ReWear — Circular Fashion Platform
 * Complete project in a single file.
 *
 * This file contains the entire project: the React frontend, the Express +
 * Prisma API, the database migrations, the tests and the documentation. Running
 * it unpacks everything, installs dependencies, prepares the database and
 * starts the app on localhost.
 *
 *   node rewear-complete-project.mjs            full stack (needs PostgreSQL)
 *   node rewear-complete-project.mjs --demo     frontend only, no database
 *
 * Options
 *   --dir <path>          where to unpack        (default: ./rewear)
 *   --port <n>            port to serve on       (default: 5000, demo: 5173)
 *   --database-url <url>  PostgreSQL connection string
 *   --force               unpack over a non-empty directory
 *   --prepare             set everything up, do not start the server
 *   --yes                 accept defaults, never prompt
 *   --help                show this text
 *
 * Requirements: Node.js 20 or newer. The full stack additionally needs a
 * running PostgreSQL 15+ server; --demo needs nothing else.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';

/* ------------------------------------------------------------------ output */

const useColor =
  process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb';
const paint = (code, text) => (useColor ? `\u001b[${code}m${text}\u001b[0m` : text);
const bold = (t) => paint('1', t);
const dim = (t) => paint('2', t);
const green = (t) => paint('32', t);
const red = (t) => paint('31', t);
const amber = (t) => paint('33', t);
const cyan = (t) => paint('36', t);

const say = (msg = '') => process.stdout.write(`${msg}\n`);
const step = (n, total, msg) => say(`\n${cyan(`[${n}/${total}]`)} ${bold(msg)}`);
const ok = (msg) => say(`      ${green('✓')} ${msg}`);
const note = (msg) => say(`      ${dim(msg)}`);
const warn = (msg) => say(`      ${amber('!')} ${msg}`);

class SetupError extends Error {
  constructor(message, hint) {
    super(message);
    this.hint = hint;
  }
}

/* ------------------------------------------------------------------- args */

function parseArgs(argv) {
  const opts = {
    demo: false,
    dir: null,
    port: null,
    databaseUrl: process.env.DATABASE_URL || null,
    force: false,
    prepare: false,
    yes: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new SetupError(`Option ${arg} needs a value.`);
      }
      i += 1;
      return value;
    };

    switch (arg) {
      case '--demo': opts.demo = true; break;
      case '--dir': opts.dir = next(); break;
      case '--port': opts.port = Number(next()); break;
      case '--database-url': opts.databaseUrl = next(); break;
      case '--force': opts.force = true; break;
      case '--prepare': opts.prepare = true; break;
      case '--yes':
      case '-y': opts.yes = true; break;
      case '--help':
      case '-h': opts.help = true; break;
      default:
        throw new SetupError(`Unknown option: ${arg}`, 'Run with --help to see the options.');
    }
  }

  if (opts.port !== null && (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535)) {
    throw new SetupError(`Invalid port: ${opts.port}`);
  }
  return opts;
}

const HELP = `
${bold('ReWear — complete project in a single file')}

${bold('Usage')}
  node ${path.basename(process.argv[1] || 'rewear-complete-project.mjs')} [options]

${bold('Options')}
  --demo                Run the frontend alone in demo mode (no database,
                        no API). Fastest way to see the interface.
  --dir <path>          Directory to unpack into      (default: ./rewear)
  --port <n>            Port to serve on              (default: 5000, demo: 5173)
  --database-url <url>  PostgreSQL connection string, e.g.
                        postgresql://postgres:secret@127.0.0.1:5432/rewear
  --force               Allow unpacking into a non-empty directory
  --prepare             Do everything except starting the server
  --yes                 Accept defaults without prompting
  --help                Show this text

${bold('Requirements')}
  Node.js 20+                       node --version
  PostgreSQL 15+  (full stack)      https://www.postgresql.org/download/
`;

/* ------------------------------------------------------------------ shell */

function run(command, cwd, { capture = false, env = {} } = {}) {
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    stdio: capture ? 'pipe' : 'inherit',
    env: { ...process.env, CI: process.env.CI || '1', ...env },
  });
  return {
    ok: result.status === 0,
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function runOrThrow(command, cwd, label, hint, { capture = false, env = {} } = {}) {
  const result = run(command, cwd, { capture, env });
  if (!result.ok) {
    if (capture) {
      const tail = `${result.stdout}\n${result.stderr}`
        .split('\n')
        .filter(Boolean)
        .slice(-12)
        .join('\n');
      if (tail) say(dim(tail.replace(/^/gm, '        ')));
    }
    throw new SetupError(`${label} failed.`, hint);
  }
  return result;
}

/* -------------------------------------------------------------------- zip */

/**
 * Minimal ZIP reader. The payload is a plain deflated archive, so the central
 * directory plus `inflateRaw` is all that is needed — no native module and no
 * external `unzip` binary, which keeps this file portable.
 */
function extractZip(buffer, destination) {
  let eocd = -1;
  const floor = Math.max(0, buffer.length - 66_000);
  for (let i = buffer.length - 22; i >= floor; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x0605_4b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new SetupError('The embedded archive is corrupt (no central directory).');

  const entryCount = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  let written = 0;

  for (let i = 0; i < entryCount; i += 1) {
    if (buffer.readUInt32LE(offset) !== 0x0201_4b50) break;

    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    offset += 46 + nameLength + extraLength + commentLength;

    if (name.endsWith('/')) continue;

    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);

    const target = path.resolve(destination, name);
    // Refuse entries that would escape the destination (zip-slip).
    if (!target.startsWith(path.resolve(destination) + path.sep)) {
      throw new SetupError(`Refusing unsafe archive entry: ${name}`);
    }

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    written += 1;
  }

  return written;
}

/* --------------------------------------------------------------- helpers */

function isDirectoryEmpty(dir) {
  try {
    return fs.readdirSync(dir).length === 0;
  } catch {
    return true;
  }
}

function randomSecret() {
  return crypto.randomBytes(48).toString('base64url');
}

async function ask(question, fallback) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise((resolve) => rl.question(question, resolve));
    return answer.trim() || fallback;
  } finally {
    rl.close();
  }
}

/** `createdb` reads credentials from the environment, not the URL. */
function createdbEnv(url) {
  try {
    const parsed = new URL(url);
    const env = {};
    if (parsed.username) env.PGUSER = decodeURIComponent(parsed.username);
    if (parsed.password) env.PGPASSWORD = decodeURIComponent(parsed.password);
    return env;
  } catch {
    return {};
  }
}

function parseDatabaseUrl(url) {
  try {
    const parsed = new URL(url);
    return {
      database: parsed.pathname.replace(/^\//, '') || 'rewear',
      host: parsed.hostname,
      port: parsed.port || '5432',
    };
  } catch {
    return null;
  }
}

/**
 * The connection-string prompt is easy to misread as "type your PostgreSQL password". If the answer
 * is not a URL, treat it as a password and build the URL around it. Anything else is rejected so it
 * can never reach Prisma, which only reports it later as P1012 "the URL must start with the
 * protocol `postgresql://`" — an error that names neither the file nor the mistake.
 */
function normalizeDatabaseUrl(input) {
  const value = String(input || '').trim().replace(/^["']|["']$/g, '');
  if (!value) return null;
  if (/^postgres(ql)?:\/\//i.test(value)) return value;
  if (/^[a-z]+:\/\//i.test(value)) return null; // a real URL, but the wrong kind
  return `postgresql://postgres:${encodeURIComponent(value)}@127.0.0.1:5432/rewear`;
}

/** Rewrites key=value lines in an .env file, keeping comments and order. */
function setEnvValue(contents, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  if (pattern.test(contents)) return contents.replace(pattern, line);
  return `${contents.replace(/\s*$/, '')}\n${line}\n`;
}

/* ------------------------------------------------------------- the steps */

function checkNode() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 20) {
    throw new SetupError(
      `Node.js 20 or newer is required (found ${process.versions.node}).`,
      'Download it from https://nodejs.org — then run this file again.',
    );
  }
  return process.versions.node;
}

async function chooseTarget(opts) {
  const target = path.resolve(opts.dir || path.join(process.cwd(), 'rewear'));

  if (fs.existsSync(target) && !isDirectoryEmpty(target) && !opts.force) {
    if (opts.yes || !process.stdin.isTTY) {
      throw new SetupError(
        `Directory is not empty: ${target}`,
        'Choose another location with --dir <path>, or re-run with --force to unpack over it.',
      );
    }
    const answer = await ask(
      `      ${amber('!')} ${target} is not empty. Unpack over it? ${dim('[y/N]')} `,
      'n',
    );
    if (!/^y(es)?$/i.test(answer)) {
      throw new SetupError('Cancelled.', 'Re-run with --dir <path> to choose another location.');
    }
  }

  fs.mkdirSync(target, { recursive: true });
  return target;
}

function unpack(target) {
  const buffer = Buffer.from(PAYLOAD.replace(/\s+/g, ''), 'base64');
  const count = extractZip(buffer, target);
  return count;
}

function installDependencies(root, demo) {
  const hasFrontendLock = fs.existsSync(path.join(root, 'package-lock.json'));
  runOrThrow(
    hasFrontendLock ? 'npm ci --no-audit --no-fund' : 'npm install --no-audit --no-fund',
    root,
    'Installing frontend dependencies',
    'Check your network connection and that npm is on your PATH.',
  );
  if (demo) return;

  const backend = path.join(root, 'backend');
  const hasBackendLock = fs.existsSync(path.join(backend, 'package-lock.json'));
  runOrThrow(
    hasBackendLock ? 'npm ci --no-audit --no-fund' : 'npm install --no-audit --no-fund',
    backend,
    'Installing API dependencies',
    'Check your network connection and that npm is on your PATH.',
  );
  runOrThrow(
    'npx prisma generate',
    backend,
    'Generating the Prisma client',
    'Delete backend/node_modules and re-run this file.',
    { capture: true },
  );
}

async function configureDatabase(root, opts) {
  const backend = path.join(root, 'backend');
  const envPath = path.join(backend, '.env');

  const suggested = 'postgresql://postgres:postgres@127.0.0.1:5432/rewear';
  let url = opts.databaseUrl ? normalizeDatabaseUrl(opts.databaseUrl) : null;
  if (opts.databaseUrl && !url) {
    throw new SetupError(
      'The --database-url value is not a PostgreSQL URL.',
      `Expected something like ${suggested}`,
    );
  }

  if (!url) {
    if (opts.yes || !process.stdin.isTTY) {
      url = suggested;
      note(`Using DATABASE_URL=${suggested} (pass --database-url to change it).`);
    } else {
      for (let attempt = 0; attempt < 3 && !url; attempt += 1) {
        const answer = await ask(
          `      PostgreSQL connection string — the whole URL, or just the password\n      ${dim('[') + suggested + dim(']')}: `,
          suggested,
        );
        url = normalizeDatabaseUrl(answer);
        if (!url) {
          warn('That does not look like a connection string. Example: ' + suggested);
          continue;
        }
        if (!/^postgres(ql)?:\/\//i.test(String(answer).trim())) {
          note(`Read that as the password — using DATABASE_URL=${url.replace(/:([^:@]*):/, ':***:')}`);
        }
      }
      if (!url) url = suggested;
    }
  }

  const templatePath = path.join(backend, '.env.example');
  const template = fs.existsSync(templatePath) ? fs.readFileSync(templatePath, 'utf8') : '';
  let contents = setEnvValue(template, 'DATABASE_URL', url);
  contents = setEnvValue(contents, 'AUTH_SECRET', randomSecret());
  contents = setEnvValue(contents, 'NODE_ENV', 'development');
  fs.writeFileSync(envPath, contents);
  ok('Wrote backend/.env (generated AUTH_SECRET, local OpenAI key left empty)');

  return { url, backend, ...parseDatabaseUrl(url) };
}

function migrate(database) {
  const { backend, database: name } = database;

  const first = run('npx prisma migrate deploy', backend, { capture: true });
  if (first.ok) {
    ok('Applied database migrations');
    return;
  }

  const output = `${first.stdout}\n${first.stderr}`;

  // P1003: the database exists, the schema does not.
  if (/P1003|does not exist in the database server/i.test(output)) {
    note(`Database "${name}" not found — creating it…`);
    const parsed = parseDatabaseUrl(database.url) ?? {};
    const created = run(
      `createdb -h ${parsed.host || '127.0.0.1'} -p ${parsed.port || '5432'} "${name}"`,
      backend,
      { capture: true, env: createdbEnv(database.url) },
    );
    if (created.ok || /already exists/i.test(created.stderr)) {
      const retry = run('npx prisma migrate deploy', backend, { capture: true });
      if (retry.ok) {
        ok('Created the database and applied migrations');
        return;
      }
    }
  }

  if (/P1001|Can't reach database server/i.test(output)) {
    throw new SetupError(
      'PostgreSQL is not reachable.',
      [
        'Start PostgreSQL, or point this script at a running server:',
        '  node ' + path.basename(process.argv[1] || 'rewear-complete-project.mjs') +
          ' --database-url postgresql://user:pass@127.0.0.1:5432/rewear',
        '',
        'No PostgreSQL? Run the interface alone, no database needed:',
        '  node ' + path.basename(process.argv[1] || 'rewear-complete-project.mjs') + ' --demo',
      ].join('\n'),
    );
  }

  /*
   * Show the head of the output as well as the tail. Prisma puts the actual cause in the first
   * lines ("Error code: P1012", "the URL must start with the protocol postgresql://"), while the
   * tail only carries the version banner — printing the tail alone hid the reason entirely.
   */
  const lines = output.split('\n').map((line) => line.trimEnd()).filter(Boolean);
  const head = lines.slice(0, 6);
  const tail = lines.slice(-3);
  const hints = [];
  if (/P1012|getConfig|Validation Error|must start with the protocol/i.test(output)) {
    hints.push(
      'The connection string Prisma received is not a valid URL. Open backend\\.env and check the',
      'DATABASE_URL line: one line, no quotes, no spaces, and any of @ # : / in the password',
      'percent-encoded (@ = %40, # = %23, : = %3A, / = %2F).',
    );
  } else if (/P1000|authentication failed/i.test(output)) {
    hints.push('PostgreSQL rejected the password. Re-run with --database-url to correct it.');
  } else if (/P1013|invalid port/i.test(output)) {
    hints.push('Port 5432 is wrong or PostgreSQL is listening elsewhere. Check the DATABASE_URL host/port.');
  }
  throw new SetupError(
    'Migrations failed.',
    [...head, ...(tail.length && lines.length > head.length ? ['…'] : []), ...tail, ...(hints.length ? ['', ...hints] : [])].join('\n'),
  );
}

function seedData(backend) {
  const result = run('npm run seed', backend, { capture: true });
  if (result.ok) {
    ok('Seeded the demo workspace');
    return;
  }
  // Seeding is convenient, not required — the app still runs.
  warn('Seeding reported a problem; the app will start but may look empty.');
  const tail = `${result.stdout}\n${result.stderr}`.split('\n').filter(Boolean).slice(-4);
  tail.forEach((line) => note(line));
}

/**
 * TypeScript and Rollup are memory-hungry. On a machine with little RAM the OS
 * kills them outright ("Killed"), which looks like a total failure. Bounding
 * V8's heap makes it collect instead of grow — slower, but it finishes.
 */
function heapBoundedEnv() {
  const totalGb = os.totalmem() / 1024 ** 3;
  if (totalGb >= 4) return {};
  note(`Only ${totalGb.toFixed(1)} GB of RAM — bounding the build's memory so it is not killed.`);
  return { NODE_OPTIONS: '--max-old-space-size=512' };
}

function buildFrontend(root) {
  const envLocal = path.join(root, '.env.local');
  fs.writeFileSync(
    envLocal,
    '# Written by the ReWear installer: talk to the API on the same origin.\nVITE_API_BASE_URL=/api\n',
  );

  const env = heapBoundedEnv();
  const full = run('npm run build', root, { capture: true, env });
  if (full.ok) {
    ok('Built the frontend');
    return;
  }

  /*
   * `npm run build` type-checks first, which is the memory-hungry half. On a
   * small machine that can be killed outright, so retry with the bundler alone:
   * the output is identical, only the compile-time type check is skipped (the
   * test suite and CI still cover it).
   */
  warn('The full build (type-check + bundle) failed — retrying with the bundler alone.');
  runOrThrow(
    'npx vite build',
    root,
    'Building the frontend',
    'If this keeps failing, give Node more memory: NODE_OPTIONS=--max-old-space-size=2048',
    { env },
  );
  ok('Built the frontend (without the type-check step)');
}

function buildBackend(backend) {
  runOrThrow('npm run build', backend, 'Compiling the API', 'Delete backend/node_modules and re-run this file.');
  ok('Compiled the API');
}

function startServer(command, cwd, urls, extraEnv = {}, signIn = null) {
  say('');
  say(`  ${green('─'.repeat(58))}`);
  say(`  ${bold('ReWear is running')}`);
  say('');
  urls.forEach(({ label, url }) => say(`  ${label.padEnd(14)} ${cyan(url)}`));
  if (signIn) {
    say(`  ${'Sign in'.padEnd(14)} ${signIn}`);
    say('');
  }
  say(`  ${dim('Press Ctrl+C to stop.')}`);
  say(`  ${green('─'.repeat(58))}`);
  say('');

  const child = spawn(command, {
    cwd,
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, FORCE_COLOR: useColor ? '1' : '0', ...extraEnv },
  });

  const stop = () => {
    if (!child.killed) child.kill('SIGTERM');
  };
  process.on('SIGINT', () => {
    say(`\n  ${dim('Stopping…')}`);
    stop();
    setTimeout(() => process.exit(0), 300);
  });
  process.on('SIGTERM', stop);
  child.on('exit', (code) => process.exit(code ?? 0));
}

/* ------------------------------------------------------------------- main */

function banner() {
  say('');
  say(`  ${bold('ReWear')} ${dim('· Circular Fashion Platform')}`);
  say(`  ${dim('Complete project in a single file — extracting, installing, starting.')}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    say(HELP);
    return;
  }

  banner();
  const total = opts.demo ? 3 : 7;

  step(1, total, 'Checking your environment');
  const nodeVersion = checkNode();
  ok(`Node.js ${nodeVersion}`);
  const target = await chooseTarget(opts);
  ok(`Unpacking into ${target}`);

  step(2, total, 'Unpacking the project');
  const fileCount = unpack(target);
  ok(`${fileCount} files written`);

  const port = opts.port ?? (opts.demo ? 5173 : 5000);

  if (opts.demo) {
    step(3, total, 'Installing frontend dependencies');
    installDependencies(target, true);
    ok('Dependencies installed');

    if (opts.prepare) {
      say(`\n  ${green('Ready.')} Start it with:\n    cd ${target} && npm run dev\n`);
      return;
    }
    startServer(
      `npm run dev -- --port ${port} --strictPort`,
      target,
      [
        { label: 'Interface', url: `http://localhost:${port}` },
        { label: 'Mode', url: 'demo — sample data in your browser, no API needed' },
      ],
      {},
      `${bold('click “Continue with the demo account”')} ${dim('(no password in demo mode)')}`,
    );
    return;
  }

  step(3, total, 'Installing dependencies');
  installDependencies(target, false);
  ok('Frontend and API dependencies installed');

  step(4, total, 'Preparing the database');
  const database = await configureDatabase(target, opts);
  migrate(database);
  seedData(database.backend);

  step(5, total, 'Building the frontend');
  buildFrontend(target);

  step(6, total, 'Compiling the API');
  buildBackend(database.backend);

  step(7, total, 'Starting the server');
  if (opts.prepare) {
    say(`\n  ${green('Ready.')} Start it with:\n    cd ${path.join(target, 'backend')} && npm start\n`);
    return;
  }
  startServer(
    'npm start',
    database.backend,
    [
      { label: 'App + API', url: `http://localhost:${port}` },
      { label: 'API health', url: `http://localhost:${port}/api/health` },
    ],
    { PORT: String(port) },
    `${bold('ayesha@rewear.app')} / ${bold('rewear123')}   ${dim('(also rahim@rewear.app, maya@rewear.app)')}`,
  );
}

function start() {
  main().catch((error) => {
    say('');
    if (error instanceof SetupError) {
      say(`  ${red('✗')} ${bold(error.message)}`);
      if (error.hint) {
        say('');
        error.hint.split('\n').forEach((line) => say(`    ${line}`));
      }
    } else {
      say(`  ${red('✗')} ${bold(error?.message || 'Unexpected error')}`);
      if (error?.stack) say(dim(error.stack.split('\n').slice(1, 4).join('\n')));
    }
    say('');
    process.exit(1);
  });
}

/* ---------------------------------------------------------------- payload */
/* The complete project, base64-encoded. Nothing below this line is source. */

/* The base64 payload below is injected by scripts/build-installer.mjs — do not edit by hand. */
const PAYLOAD = `__PAYLOAD_BASE64__`;

start();
