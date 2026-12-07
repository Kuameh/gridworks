# Security

## Reporting a problem

Please report security problems privately, through GitHub's **Report a vulnerability** button on the repository's Security tab, not in a public issue. Include what you found, how to reproduce it, and which versions are affected. You'll get a reply within a week.

## Supported versions

Fixes go into the latest minor release of each package.

## What Gridworks guards against

- **Formula injection in CSV.** Text cells starting with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading apostrophe, unless the whole cell is a plain number. Excel files write text as text, never as formulas.
- **Oversized and malicious uploads.** `readUpload` checks the file size before reading, unpacks Excel files as a stream and stops at a limit on unpacked bytes (20 MB) and on parts (200), whatever sizes the zip claims, and caps the number of rows. All limits are options.
- **Unknown export requests.** `runExport` refuses unknown formats, presets and columns by name before reading any rows, and refuses more rows than `maxRows`.

Gridworks doesn't authenticate or authorise anything. Check who may export or import what on your server, and take the tenant and role from the session, not from the request.
