# API

## `loadOff(input, options?)`

Reads `.off` and returns a promise of a `OffLoadResult`.

`input` is the file's contents (`ArrayBuffer`, `Uint8Array` or string), a browser `File`, `{ name, data }`, or an iterable of files. Zip archives among them are opened.

It throws a `OffImportError` for input that isn't OFF.

### Options

| Option | Default | Meaning |
| --- | --- | --- |
| `main` | the first .off file | The file to open, if several are given. |
| `upAxis` | 'y' | `'z'` turns a Z-up model to Y up. |
| `unitScale` | 1 | Metres per unit. |

### `OffLoadResult`

| Field | Type | Meaning |
| --- | --- | --- |
| `group` | `THREE.Group` | The model. |
| `header` | `OffHeader` | The keyword, counts, and what each vertex has. |
| `warnings` | `string[]` | Problems that didn't stop the import. |
| `stats` | object | Counts of meshes, triangles, lines and points. |

See the package's `index.d.ts` for every exported type and helper.
