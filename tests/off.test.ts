import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadOff, OffImportError } from '../src/index.js';

const mesh = (g: THREE.Object3D) => {
  let m: THREE.Mesh | THREE.Points | undefined;
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) m = o as THREE.Mesh; });
  return m!;
};

// A unit cube: 8 vertices and 6 quads, with comments and a coloured face.
const CUBE = `OFF
# a cube
8 6 12
0 0 0
1 0 0
1 1 0
0 1 0
0 0 1
1 0 1
1 1 1
0 1 1
4 0 3 2 1
4 4 5 6 7 255 0 0
4 0 1 5 4
4 1 2 6 5
4 2 3 7 6
4 3 0 4 7
`;

describe('OFF', () => {
  it('reads polygons with face colours', async () => {
    const r = await loadOff(CUBE);
    expect(r.header).toMatchObject({ keyword: 'OFF', vertices: 8, faces: 6, edges: 12 });
    expect(r.stats).toMatchObject({ polygons: 6, triangles: 12, faceColors: true });
    const m = mesh(r.group) as THREE.Mesh;
    const colors = m.geometry.getAttribute('color');
    // The top face, second, is red; the others are grey.
    expect(colors.getX(6)).toBeCloseTo(1);
    expect(colors.getY(6)).toBeCloseTo(0);
    expect(colors.getX(0)).toBeCloseTo(colors.getY(0));
  });

  it('reads COFF vertex colours and NOFF normals', async () => {
    const coff = await loadOff('COFF\n3 1 0\n0 0 0 1 0 0 1\n1 0 0 0 1 0 1\n0 1 0 0 0 1 1\n3 0 1 2\n');
    expect(coff.header.vertexColors).toBe(true);
    const c = (mesh(coff.group) as THREE.Mesh).geometry.getAttribute('color');
    expect([c.getX(0), c.getY(1), c.getZ(2)]).toEqual([1, 1, 1]);

    const noff = await loadOff('NOFF 3 1 0\n0 0 0 0 0 1\n1 0 0 0 0 1\n0 1 0 0 0 1\n3 0 1 2\n');
    expect((mesh(noff.group) as THREE.Mesh).geometry.getAttribute('normal').getZ(0)).toBe(1);
  });

  it('reads homogeneous coordinates, point sets, Z-up models and units', async () => {
    const four = await loadOff('4OFF\n3 1 0\n0 0 0 1\n2 0 0 2\n0 4 0 2\n3 0 1 2\n');
    const p = (mesh(four.group) as THREE.Mesh).geometry.getAttribute('position');
    expect([p.getX(1), p.getY(2)]).toEqual([1, 2]);

    const pts = await loadOff('OFF\n2 0 0\n0 0 0\n1 1 1\n', { upAxis: 'z', unitScale: 0.001 });
    expect(pts.stats.points).toBe(2);
    expect(pts.group.rotation.x).toBeCloseTo(-Math.PI / 2);
    expect(pts.group.scale.x).toBe(0.001);
  });

  it('warns about bad faces and refuses files that are not OFF', async () => {
    const r = await loadOff('OFF\n3 2 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n3 0 1 9\n');
    expect(r.stats.polygons).toBe(1);
    expect(r.warnings[0]).toContain('Face 1');
    await expect(loadOff('PLY\n')).rejects.toThrow(OffImportError);
    await expect(loadOff('OFF\n3 1 0\n0 0 0\n')).rejects.toThrow(/ends early/);
  });
});
