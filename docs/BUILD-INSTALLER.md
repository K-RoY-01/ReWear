# Building the single-file installer

Produces `ReWear-complete-project.mjs` — the whole project inside one file that
anyone can run with `node ReWear-complete-project.mjs`.

## Inputs

| File | Role |
| --- | --- |
| `scripts/installer-template.mjs` | The installer logic, with a `__PAYLOAD_BASE64__` placeholder |
| the project tree | Zipped and injected into that placeholder |
| `scripts/build-installer.mjs` | Does the zipping and injection |

Never hand-edit the generated `.mjs` — it is 24 MB of base64. Change the
template or the sources, then rebuild.

## Build

From the project root, in **Command Prompt** or PowerShell:

```bat
node scriptsuild-installer.mjs
```

Or double-click `scripts\build-installer.cmd`, which checks for Node, runs the
build and keeps the window open so you can read the result.

Expected output:

```
payload    322 files, 60 directories, 17.6 MB zipped
installer  ReWear-complete-project.mjs (23.8 MB)
```

Options:

```bash
node scripts/build-installer.mjs --out dist/ReWear-complete-project.mjs
node scripts/build-installer.mjs --keep-zip /tmp/payload.zip
```

`--keep-zip` keeps the intermediate archive so you can inspect it with
`unzip -l`.

## What is deliberately left out

`node_modules`, `dist`, `.git`, `.arena`, `uploads/`, every `.env*` except
`.env.example`, plus `*.zip`, `*.log` and `*.tsbuildinfo`.

Secrets never ship, and anything rebuildable is rebuilt on the target machine.
The one exception is `uploads/.gitkeep`, kept so the folder exists after unpack.

## Getting the builder onto a machine without PowerShell

`tar` ships with Windows 10 and later and extracts `.zip`, so the whole flow can
be done from `cmd`:

```bat
cd /d %USERPROFILE%\Downloads
tar -xf rewear-installer-builder-patch.zip -C %USERPROFILE%\Downloads\ReWear\rewear
cd /d %USERPROFILE%\Downloads\ReWear\rewear
node scripts\build-installer.mjs
```

## Verify before distributing

```bash
node --check ReWear-complete-project.mjs        # syntax
node ReWear-complete-project.mjs --help         # CLI works
```

Then unpack into a throwaway directory and look inside:

```bash
node ReWear-complete-project.mjs --prepare --demo --yes --dir /tmp/rewear-test
ls /tmp/rewear-test/backend/src/services/google-oauth.service.ts
rm -rf /tmp/rewear-test
```

The build also self-checks: it refuses to write a file whose embedded payload
does not decode to an archive with a valid central directory.

## Why a hand-written ZIP writer

`zip` is not present on stock Windows, and PowerShell 5.1's `Compress-Archive`
writes backslash path separators, which other platforms read as a single file
with a strange name. Writing the archive in Node (CRC-32 plus `deflateRawSync`)
keeps the payload byte-identical regardless of which OS built it.

## Shipping it

Send the single `.mjs` file. The recipient needs only Node.js 20+:

```bash
node ReWear-complete-project.mjs
```
