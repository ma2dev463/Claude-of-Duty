/**
 * PRELOADED CITY DRESSING
 *
 * A small set of static CC0 GLB landmarks from the Low Poly City Kit
 * (https://github.com/kayquer/kit-cidade-lowpoly, CC0 1.0).
 * Models are fetched and fully loaded during WorldSystem.init(), before the
 * engine starts its frame loop. Their materials are then included in the normal
 * shader pre-warm pass. No model or geometry is created while playing.
 *
 * The models are deliberately lightweight skyline / rooftop landmarks. The
 * existing authored level remains the detailed traversable blockout; these
 * landmarks add scale and additional grapple/parkour surfaces around its edge.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = 'https://cdn.jsdelivr.net/gh/kayquer/kit-cidade-lowpoly@d9de7e25d476d8b8572971840b129c28a68e9cf7/models/';

const LANDMARKS = [
  // Four high-rise landmarks create a taller skyline and long upward hook lines.
  { file: 'residencial/predio_alto.glb', x: -38, z: 39, height: 38, yaw: 0.2 },
  { file: 'residencial/predio_apartamentos.glb', x: 38, z: 39, height: 34, yaw: -0.4 },
  { file: 'comercial/escritorio.glb', x: -39, z: -37, height: 37, yaw: 0.7 },
  { file: 'comercial/hotel.glb', x: 39, z: -37, height: 40, yaw: -0.8 },
  { file: 'comercial/mercado.glb', x: 31, z: -1, height: 15, yaw: 0.3 },
  // Two outer towers make the playable district feel broader and add alternate
  // grapple targets instead of forcing every route through the central street.
  { file: 'residencial/predio_alto.glb', x: -51, z: 1, height: 35, yaw: 0.45 },
  { file: 'comercial/hotel.glb', x: 51, z: 1, height: 36, yaw: -0.35 },
];

function setBootMessage(message) {
  const node = document.getElementById('boot-status');
  if (node) node.textContent = message;
}

export async function preloadCityAssets({ root, physics, assembler }) {
  const loader = new GLTFLoader();
  const assetRoot = new THREE.Group();
  assetRoot.name = 'preloaded-city-landmarks';
  let completed = 0;
  const models = await Promise.all(
    LANDMARKS.map(async (item) => {
      try {
        const gltf = await loader.loadAsync(BASE + item.file);
        completed++;
        setBootMessage(`Loaded city assets ${completed}/${LANDMARKS.length}…`);
        return { item, model: gltf.scene };
      } catch (error) {
        completed++;
        setBootMessage(`Loading city assets ${completed}/${LANDMARKS.length}…`);
        console.warn(`[world] city asset skipped: ${item.file}`, error);
        return null;
      }
    })
  );

  let loadedCount = 0;
  for (const entry of models) {
    if (!entry) continue;
    const { item, model } = entry;
    loadedCount++;
    model.name = item.file.split('/').pop().replace('.glb', '');
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y < 0.001) continue;

    model.scale.setScalar(item.height / size.y);
    model.updateMatrixWorld(true);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    const worldPos = assembler.toWorld(item.x, 0, item.z);

    model.position.set(worldPos.x, -scaledBounds.min.y, worldPos.z);
    model.rotation.y = item.yaw + (assembler.ry ?? 0);
    model.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = false;
      object.receiveShadow = false;
      object.frustumCulled = true;
      object.userData.cityAsset = true;
    });
    assetRoot.add(model);
  }

  root.add(assetRoot);
  assetRoot.updateMatrixWorld(true);

  // Register every landmark once, then build the static BVH once. This makes
  // their rooftops/walls available to the existing world collision queries.
  physics.addStaticGroup(assetRoot, 'concrete');
  physics.rebuildStatic();

  console.info(`[world] preloaded ${loadedCount}/${LANDMARKS.length} CC0 city landmarks`);
  return assetRoot;
}
