#!/usr/bin/env node
/**
 * Builds the single-file installer: `ReWear-complete-project.mjs`.
 *
 *   node scripts/build-installer.mjs
 *   node scripts/build-installer.mjs --out dist/ReWear-complete-project.mjs
 *   node scripts/build-installer.mjs --keep-zip /tmp/payload.zip
 *
 * How the single file works
 * -------------------------
 * The installer is a plain Node script with one enormous string in it: a ZIP of
 * this project, base64-encoded. Run it and it base64-decodes the string, inflates
 * the archive with `zlib.inflateRawSync`, writes the files out, then installs and
 * starts the app. No network, no second file, nothing to misplace.
 *
 * This script produces that file from two inputs:
 *
 *   scripts/installer-template.mjs  the installer logic, with `__PAYLOAD_BASE64__`
 *                                   where the data goes
 *   the project tree                zipped into that placeholder
 *
 * The ZIP is written by hand here rather than shelled out to `zip` or
 * `Compress-Archive`, because those differ by platform (PowerShell 5.1 writes
 * backslash separators, which break on macOS and Linux). A tiny writer keeps the
 * payload byte-identical no matter which machine built it.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

/* ------------------------------------------------------------------ config */

/**
 * Never embedded in the payload.
 *
 * `node_modules` and `dist` are rebuilt on the target machine, `.env` holds
 * secrets, and the rest is either machine-local or is the installer itself.
 */
const EXCLUDE_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.arena',
  '.vscode',
  '.idea',
  'coverage',
  '.cache',
  '.local',
  'uploads',
  '__pycache__',
]);

const EXCLUDE_FILE_PATTERNS = [
  /\.env($|\.(?!example$))/, // .env, .env.local — but not .env.example
  /\.log$/,
  /\.tsbuildinfo$/,
  /\.zip$/,
  /\.DS_Store$/,
  /^ReWear-complete-project.*\.mjs$/,
  /^rewear-.*\.mjs$/,
  /^npm-debug/,
];

/** Kept even though it sits in an excluded directory. */
const KEEP_FILES = new Set(['uploads/.gitkeep']);

function isIncluded(relativePath) {
  if (KEEP_FILES.has(relativePath)) return true;

  const segments = relativePath.split('/');
  if (segments.some((segment) => EXCLUDE_DIRS.has(segment))) return false;

  const base = segments[segments.length - 1];
  return !EXCLUDE_FILE_PATTERNS.some((pattern) => pattern.test(base));
}

/* -------------------------------------------------------------- file walk */

function collectFiles(dir, prefix = '') {
  const found = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );

  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolute = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      // Skip excluded directories, unless a KEEP_FILES entry lives inside one
      // (uploads/ is excluded but uploads/.gitkeep must survive).
      const rescued = [...KEEP_FILES].some((keep) => keep.startsWith(`${relative}/`));
      if (!rescued && EXCLUDE_DIRS.has(entry.name)) continue;
      found.push(...collectFiles(absolute, relative));
      continue;
    }

    if (entry.isFile() && isIncluded(relative)) {
      found.push({ relative, absolute });
    }
  }

  return found;
}

/* ------------------------------------------------------------- zip writer */

/* CRC-32 (IEEE 802.3), the checksum ZIP requires for every entry. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** DOS date/time, which is what ZIP stores instead of a unix timestamp. */
function dosDateTime(date) {
  const time =
    (Math.floor(date.getSeconds() / 2) & 0x1f) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getHours() & 0x1f) << 11);
  const day =
    (date.getDate() & 0x1f) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    ((Math.max(date.getFullYear() - 1980, 0) & 0x7f) << 9);
  return { time, day };
}

function buildZip(files) {
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(file.relative, 'utf8');
    const raw = fs.readFileSync(file.absolute);
    const deflated = zlib.deflateRawSync(raw, { level: 9 });
    // Store uncompressed when deflate makes it bigger (already-compressed assets).
    const useDeflate = deflated.length < raw.length;
    const body = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const checksum = crc32(raw);
    const { time, day } = dosDateTime(fs.statSync(file.absolute).mtime);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // local file header
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // extra field length

    chunks.push(local, name, body);

    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0); // central directory header
    header.writeUInt16LE(20, 4); // version made by
    header.writeUInt16LE(20, 6); // version needed
    header.writeUInt16LE(0x0800, 8);
    header.writeUInt16LE(method, 10);
    header.writeUInt16LE(time, 12);
    header.writeUInt16LE(day, 14);
    header.writeUInt32LE(checksum, 16);
    header.writeUInt32LE(body.length, 20);
    header.writeUInt32LE(raw.length, 24);
    header.writeUInt16LE(name.length, 28);
    header.writeUInt16LE(0, 30); // extra
    header.writeUInt16LE(0, 32); // comment
    header.writeUInt16LE(0, 34); // disk number start
    header.writeUInt16LE(0, 36); // internal attributes
    header.writeUInt32LE(0o644 << 16, 38); // external attributes (unix perms)
    header.writeUInt32LE(offset, 42); // relative offset of local header

    central.push(Buffer.concat([header, name]));
    offset += local.length + name.length + body.length;
  }

  const centralBuffer = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); // end of central directory
  end.writeUInt16LE(0, 4); // this disk
  end.writeUInt16LE(0, 6); // disk with central directory
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...chunks, centralBuffer, end]);
}

/* ------------------------------------------------------------------- main */

function parseArgs(argv) {
  const options = {
    out: path.join(root, 'ReWear-complete-project.mjs'),
    keepZip: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') options.out = path.resolve(argv[++i]);
    else if (argv[i] === '--keep-zip') options.keepZip = path.resolve(argv[++i]);
    else if (argv[i] === '--help') {
      console.log(
        'Usage: node scripts/build-installer.mjs [--out <file>] [--keep-zip <file>]',
      );
      process.exit(0);
    }
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));

  const templatePath = path.join(here, 'installer-template.mjs');
  const template = fs.readFileSync(templatePath, 'utf8');
  if (!template.includes('__PAYLOAD_BASE64__')) {
    throw new Error(`Template is missing the __PAYLOAD_BASE64__ placeholder: ${templatePath}`);
  }

  const files = collectFiles(root);
  if (files.length === 0) throw new Error('Nothing to package — is the exclude list too broad?');

  const zip = buildZip(files);
  if (options.keepZip) fs.writeFileSync(options.keepZip, zip);

  // 84 characters per line keeps the payload grep-able and editors responsive;
  // the installer strips all whitespace before decoding, so wrapping is free.
  const base64 = zip.toString('base64');
  const wrapped = base64.replace(/(.{84})/g, '$1\n').trimEnd();

  const output = template.split('__PAYLOAD_BASE64__').join(wrapped);

  // Self-check: the produced file must decode to an archive with a central
  // directory, or the installer would fail only on the user's machine.
  if (output.includes('__PAYLOAD_BASE64__')) {
    throw new Error('The placeholder survived substitution — is it mentioned twice in the template?');
  }
  const embeddedStart = output.indexOf('const PAYLOAD = `') + 'const PAYLOAD = `'.length;
  const embedded = Buffer.from(
    output.slice(embeddedStart, output.indexOf('`;', embeddedStart)).replace(/\s+/g, ''),
    'base64',
  );
  let sawEocd = false;
  for (let i = embedded.length - 22; i >= Math.max(0, embedded.length - 66_000); i -= 1) {
    if (embedded.readUInt32LE(i) === 0x06054b50) {
      sawEocd = true;
      break;
    }
  }
  if (!sawEocd) throw new Error('The embedded payload does not decode to a valid archive.');

  fs.mkdirSync(path.dirname(options.out), { recursive: true });
  fs.writeFileSync(options.out, output);

  const uniqueDirs = new Set(files.map((f) => path.dirname(f.relative)));
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  console.log(`payload    ${files.length} files, ${uniqueDirs.size} directories, ${mb(zip.length)} zipped`);
  console.log(`installer  ${options.out} (${mb(fs.statSync(options.out).size)})`);
  if (options.keepZip) console.log(`zip kept   ${options.keepZip}`);
}

main();
