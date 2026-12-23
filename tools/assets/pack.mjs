// Shrinks GLBs for the web: resize + WebP textures, weld, quantise, meshopt.  node pack.mjs <kind> <in...> <out>
//   character <in.glb> <out.glb> | props <dir> <out.glb> | vehicle <in.glb> <out.glb> | world <in.glb> <out.glb>
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, textureCompress, meshopt, mergeDocuments, metalRough, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [kind, ...a] = process.argv.slice(2), out = a.pop(); let doc;
const PROP1K = /^(register|locker|icebox|dumpster|payphone|coffeemaker|radio|tv|desk|sofa)$/;
if (kind === 'props') {
  doc = new Document(); const files = fs.readdirSync(a[0]).filter(f => f.endsWith('.glb') && !f.startsWith('veh_'));
  for (const f of files) { const d = await io.read(path.join(a[0], f)), n = f.slice(0, -4); await d.transform(metalRough()); for (const t of d.getRoot().listTextures()) t.setName((PROP1K.test(n) ? 'L_' : 'S_') + n + '_' + t.getName()); for (const m of d.getRoot().listMaterials()) m.setName(n + '|' + m.getName()); mergeDocuments(doc, d); }
  const s = doc.getRoot().listScenes(), main = s[0]; for (const x of s.slice(1)) { for (const c of x.listChildren()) main.addChild(c); x.dispose(); } doc.getRoot().setDefaultScene(main); await doc.transform(unpartition());
} else { doc = await io.read(a[0]); await doc.transform(metalRough()); }
const tex = (size, re, q = 78) => textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: q, slots: re, effort: 5 });
const T = [dedup({ keepUniqueNames: true }), prune({ keepAttributes: true })];
if (kind === 'character') {
  for (const m of doc.getRoot().listMaterials()) { const n = m.getName(); if (!/^(skin|cloth)/.test(n)) { m.setNormalTexture(null); } m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); }
  for (const t of doc.getRoot().listTextures()) { const ms = doc.getRoot().listMaterials().filter(m => m.getBaseColorTexture() === t || m.getNormalTexture() === t), n = ms.map(m => m.getName()).join(); t.setName((/eyes|mouth|teeth|brow|lash/.test(n) ? 'S_' : 'L_') + n); }
  T.push(prune({ keepAttributes: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 74, pattern: /^L_/, slots: /^baseColor/, effort: 5 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 74, pattern: /^L_/, slots: /^normal/, effort: 5 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], quality: 78, pattern: /^S_/, effort: 5 }));
} else if (kind === 'props') { T.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 74, pattern: /^L_/, effort: 5 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [320, 320], quality: 74, pattern: /^S_/, effort: 5 })); }
else if (kind === 'vehicle') T.push(tex(512, /.*/, 72));
if (kind !== 'world') T.push(weld());
if (kind === 'world') for (const n of doc.getRoot().listNodes()) if (n.getMesh() && n.getName().startsWith('dyn:')) { const c = doc.createNode(n.getName().slice(4) + '_m').setMesh(n.getMesh()); n.setMesh(null).addChild(c); } // quantising recentres mesh nodes, so hinges keep their own parent
T.push(dedup({ keepUniqueNames: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: kind === 'world' ? 16 : 14, quantizeTexcoord: kind === 'world' ? 16 : 13, quantizeNormal: 10, quantizeColor: 8 }));
await doc.transform(...T); await io.write(out, doc); console.log(path.basename(out), (fs.statSync(out).size / 1024 | 0) + ' KB');
