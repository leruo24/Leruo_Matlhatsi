// Decompress site models for Blender, which can't read meshopt-compressed glTF:
//   node tools/decompress_props.mjs <out folder> hilux_hi f1_hi mustang_hi
// Needs @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions and meshoptimizer
// (npm install them in a scratch folder; they aren't site dependencies).
import { fileURLToPath } from 'url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { dequantize } from '@gltf-transform/functions';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(3)) {
  const doc = await io.read(`${ROOT}/assets/world/props/${f}.glb`);
  await doc.transform(dequantize());
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression' || e.extensionName === 'KHR_mesh_quantization') e.dispose();
  await io.write(`${process.argv[2]}/${f}.glb`, doc); console.log('wrote', f);
}
