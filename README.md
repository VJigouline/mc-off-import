# mc-off-import

An OFF importer for [three.js](https://threejs.org/), written in TypeScript. It reads Object File Format meshes, as written by Geomview, CGAL, MeshLab and the Princeton Shape Benchmark, with their variants for colours, normals, texture coordinates and homogeneous coordinates. It was made for [SceneEditor](https://github.com/VJigouline/SceneEditor), and works in any three.js application.

```ts
import { loadOff } from 'mc-off-import';

const result = await loadOff(await file.text());
scene.add(result.group);
console.log(result.warnings);       // anything that couldn't be read
```

## What it reads

- OFF, COFF (vertex colours), NOFF (normals), STOFF (texture coordinates), 4OFF (homogeneous coordinates) and nOFF (other dimensions), and their combinations.
- Polygons of any size, fanned into triangles, with face colours.
- Files with vertices only, as points.
- Comments.

Binary OFF is not read. Faces with invalid vertex indices are left out with a warning. See [Formats and support](Documentation/Support.md) for the details.

## Install

The package is not on the npm registry. Install it from GitHub:

```sh
npm install github:VJigouline/mc-off-import
```

`three` (r160 or later) is a peer dependency. The package builds itself on install.

## Documentation

- [Getting started](Documentation/GettingStarted.md)
- [API](Documentation/API.md)
- [Formats and support](Documentation/Support.md)
- [Using it in SceneEditor](Documentation/SceneEditor.md)

## Development

```sh
npm install
npm test           # unit tests, with Vitest
npm run typecheck
npm run build      # dist/
```

The tests write their own files. It needs Node.js 22 or later.

## Licence

[MIT](LICENSE)
