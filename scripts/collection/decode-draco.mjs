// Smithsonian GLBs are Draco-compressed and the bpy wheel ships without the decoder.
// usage: NODE_PATH-less; run from a directory that has @gltf-transform/core, @gltf-transform/extensions and draco3dgltf installed
//   node decode-draco.mjs <modulesDir> <in.glb> <out.glb>
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const [, , modulesDir, input, output] = process.argv;
const require = createRequire(path.join(path.resolve(modulesDir), 'noop.js'));
const load = (name) => import(pathToFileURL(require.resolve(name)).href);

const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const draco3d = (await load('draco3dgltf')).default;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(input);
for (const ext of doc.getRoot().listExtensionsUsed()) {
  if (ext.extensionName === 'KHR_draco_mesh_compression') ext.dispose();
}
await io.write(output, doc);
