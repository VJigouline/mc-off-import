// Reads Object File Format meshes, as written by Geomview, CGAL, MeshLab and the Princeton Shape
// Benchmark: OFF with its variants COFF (vertex colours), NOFF (normals), STOFF (texture
// coordinates), 4OFF (homogeneous coordinates) and nOFF (a dimension other than three).

import * as THREE from 'three';
import { countModel, ImportFiles, orient, type ImportInput, type ImportStats } from './common.js';

export { ImportFiles, countModel } from './common.js';
export type { ImportInput, ImportFile, ImportData, ImportStats } from './common.js';

export interface OffOptions {
  /** The .off file to open, if several are given. By default, the first. */
  main?: string;
  /** OFF has no up axis; the default is Y up. Use 'z' for Z-up models. */
  upAxis?: 'y' | 'z';
  /** Metres per unit. OFF has no units; the default, 1, leaves the model as it is. */
  unitScale?: number;
}

export interface OffHeader {
  /** The keyword: OFF, COFF, NOFF, STOFF, 4OFF, nOFF and their combinations. */
  keyword: string;
  vertices: number;
  faces: number;
  edges: number;
  /** What each vertex has besides its position. */
  vertexColors: boolean;
  normals: boolean;
  textureCoordinates: boolean;
}

export interface OffLoadResult {
  /** The mesh, in a group named after the file. */
  group: THREE.Group;
  header: OffHeader;
  warnings: string[];
  stats: ImportStats & { polygons: number; faceColors: boolean };
}

export class OffImportError extends Error {
  override name = 'OffImportError';
}

/** Reads an OFF mesh. Polygons are fanned into triangles; face colours and vertex colours are kept. */
export async function loadOff(input: ImportInput, options: OffOptions = {}): Promise<OffLoadResult> {
  const files = await ImportFiles.from(input, 'model.off');
  const main = files.main(['off', 'coff', 'noff'], options.main) ?? files.files[0];
  if (!main) throw new OffImportError('There is no .off file to open');
  const text = files.text(main);
  // Comments run from # to the end of a line; the rest is a stream of numbers.
  const lines = text.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
  const first = lines[0] ?? '';
  const keyword = /^(ST)?(C)?(N)?(4)?(n)?OFF(\s+BINARY)?/.exec(first);
  if (!keyword) throw new OffImportError(`${main.name} is not an OFF file: it does not start with OFF`);
  if (keyword[6]) throw new OffImportError('Binary OFF files are not read');
  // Lines of numbers after the keyword, which may share its line with the counts.
  const rest = first.slice(keyword[0].length).trim();
  const body = [...(rest ? [rest] : []), ...lines.slice(1)].map((l) => l.split(/\s+/).map(Number));
  let line = 0;
  const take = () => {
    const v = body[line++];
    if (!v) throw new OffImportError(`${main.name} ends early`);
    return v;
  };
  // Per-line reading is needed for colours, which have a variable number of values.
  let dimension = 3;
  if (keyword[5]) dimension = take()[0]!;
  const homogeneous = !!keyword[4];
  const header: OffHeader = {
    keyword: keyword[0],
    vertices: 0,
    faces: 0,
    edges: 0,
    vertexColors: !!keyword[2],
    normals: !!keyword[3],
    textureCoordinates: !!keyword[1],
  };
  [header.vertices = NaN, header.faces = NaN, header.edges = 0] = take();
  if (![header.vertices, header.faces].every((n) => Number.isInteger(n) && n >= 0)) throw new OffImportError(`${main.name} has an invalid vertex or face count`);
  const warnings: string[] = [];
  const size = dimension + (homogeneous ? 1 : 0);
  const pos = new Float32Array(header.vertices * 3);
  const nrm = header.normals ? new Float32Array(header.vertices * 3) : undefined;
  const col = header.vertexColors ? new Float32Array(header.vertices * 3) : undefined;
  const uv = header.textureCoordinates ? new Float32Array(header.vertices * 2) : undefined;
  const color = new THREE.Color();
  const toColor = (values: number[]) => {
    // Integer colours run to 255, others to 1; colours are sRGB.
    const scale = values.some((v) => v > 1) ? 1 / 255 : 1;
    return color.setRGB(values[0]! * scale, values[1]! * scale, values[2]! * scale, THREE.SRGBColorSpace);
  };

  // Vertex lines may hold 3 or 4 colour values after the fixed fields.
  const fixed = size + (header.normals ? 3 : 0);
  for (let i = 0; i < header.vertices; i++, line++) {
    const v = body[line];
    if (!v || v.length < size) throw new OffImportError(`${main.name} ends early, at vertex ${i}`);
    const w = homogeneous ? v[dimension] || 1 : 1;
    pos[i * 3] = v[0]! / w;
    pos[i * 3 + 1] = (v[1] ?? 0) / w;
    pos[i * 3 + 2] = dimension > 2 ? v[2]! / w : 0;
    let k = size;
    if (nrm) {
      nrm.set(v.slice(k, k + 3), i * 3);
      k += 3;
    }
    if (col) {
      const c = toColor(v.slice(k, k + 3));
      col.set([c.r, c.g, c.b], i * 3);
      k += v.length - fixed >= 4 + (uv ? 2 : 0) ? 4 : 3;
    }
    if (uv) uv.set(v.slice(k, k + 2), i * 2);
  }
  if (dimension !== 3) warnings.push(`The model has ${dimension} dimensions; only the first three are used`);

  const index: number[] = [];
  const faceColor: number[] = [];
  let faceColors = false;
  let polygons = 0;
  for (let f = 0; f < header.faces; f++, line++) {
    const v = body[line];
    if (!v) throw new OffImportError(`${main.name} ends early, at face ${f}`);
    const n = v[0]!;
    const ids = v.slice(1, 1 + n);
    if (ids.length < n || ids.some((i) => !(i >= 0 && i < header.vertices))) {
      warnings.push(`Face ${f} has an invalid vertex index and was left out`);
      continue;
    }
    polygons++;
    const rest = v.slice(1 + n);
    if (rest.length >= 3) faceColors = true;
    const c = rest.length >= 3 ? toColor(rest) : null;
    for (let k = 1; k + 1 < n; k++) {
      index.push(ids[0]!, ids[k]!, ids[k + 1]!);
      faceColor.push(c ? c.r : -1, c ? c.g : -1, c ? c.b : -1);
    }
  }

  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nrm) geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (col) geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const name = main.name.replace(/\\/g, '/').split('/').pop()!.replace(/\.[^.]+$/, '');
  let object: THREE.Object3D;
  if (index.length) {
    geometry.setIndex(index);
    if (faceColors) {
      // Each triangle takes its face's colour, so the mesh is unindexed.
      geometry = geometry.toNonIndexed();
      const colors = new Float32Array(geometry.getAttribute('position').count * 3);
      const fallback = new THREE.Color(0xcccccc);
      for (let tri = 0; tri < faceColor.length / 3; tri++) {
        const has = faceColor[tri * 3]! >= 0;
        for (let k = 0; k < 3; k++) colors.set(has ? faceColor.slice(tri * 3, tri * 3 + 3) : [fallback.r, fallback.g, fallback.b], (tri * 3 + k) * 3);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    if (!nrm || faceColors) geometry.computeVertexNormals();
    const vertexColors = !!geometry.getAttribute('color');
    object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name, color: vertexColors ? 0xffffff : 0xcccccc, vertexColors, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }));
  } else {
    // A file with vertices only is a point set.
    object = new THREE.Points(geometry, new THREE.PointsMaterial({ name, color: col ? 0xffffff : 0x888888, vertexColors: !!col, size: 2, sizeAttenuation: false }));
  }
  object.name = name;
  const group = orient(object, name, options.upAxis === 'z', options.unitScale ?? 1);
  return { group, header, warnings, stats: { ...countModel(group), polygons, faceColors } };
}
