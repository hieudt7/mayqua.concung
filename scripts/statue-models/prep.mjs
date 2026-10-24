/**
 * Turns a heavy scanned statue (≈2 M triangles, colour textures, 60 MB) into a web-ready paint model: colour and
 * textures dropped (the plaster comes from the paint texture), vertices welded and decimated with meshoptimizer while
 * keeping the artist's UV layout, border vertices locked.
 *   cd <any empty dir> && npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer
 *   node <repo>/scripts/statue-models/prep.mjs in.glb out.glb 0.015 0.01        (ratio, error)
 * These packages are build-time only and are not dependencies of the game.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [src, out, ratioArg = '0.015', errArg = '0.01'] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
const prim = root.listMeshes()[0].listPrimitives()[0];
console.log('triangles before', prim.getIndices().getCount() / 3);
prim.setMaterial(null);
for (const m of root.listMaterials()) m.dispose();
for (const t of root.listTextures()) t.dispose();
await doc.transform(weld({ tolerance: 0 }), simplify({ simplifier: MeshoptSimplifier, ratio: Number(ratioArg), error: Number(errArg), lockBorder: true }), prune());
console.log('triangles after', root.listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3);
await io.write(out, doc);
console.log('wrote', out, (statSync(out).size / 1e6).toFixed(2), 'MB');
