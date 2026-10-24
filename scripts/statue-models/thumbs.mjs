/**
 * Renders the chooser thumbnails from the ORIGINAL coloured scans (docs/Tô Tượng/new_3D), so the list shows each
 * statue the way it was designed. Needs the dev server running (npm run dev) and playwright-core + Chrome:
 *   node scripts/statue-models/thumbs.mjs   (PNG output; convert to WebP 256px with ImageMagick)
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('../../', import.meta.url).pathname);
const OUT = join(ROOT, 'public/assets/statues/thumbs');
const SRC = join(ROOT, 'docs/Tô Tượng/new_3D');
const URL_ = process.env.DEV_URL ?? 'http://127.0.0.1:5173';
const FILES = {
  dragon: 'cute dragon 3d model.glb', bunny: 'cute bunny 3d model.glb', cat: 'cute cat 3d model.glb', 'plush-cat': 'cute plush cat 3d model.glb',
  'pink-plush-cat': 'pink cat plush 3d model.glb', 'flower-cat': 'pastel flowered cat 3d model.glb', 'hello-kitty': 'hello kitty character 3d model.glb',
  'white-dog': 'white dog 3d model.glb', 'purple-panda': 'purple panda 3d model.glb', dinosaur: 'dinosaur plush 3d model.glb', unicorn: 'cute unicorn 3d model.glb',
  'frozen-doll': 'frozen doll 3d model.glb', 'princess-doll': 'princess character 3d model.glb', 'hooded-hero': 'stylized hooded character 3d model.glb', spiderman: 'spiderman 3d model.glb',
};
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
await page.goto(`${URL_}/onboarding/mascot`);
for (const [id, file] of Object.entries(FILES)) {
  const url = `${URL_}/@fs${join(SRC, file).split('/').map(encodeURIComponent).join('/')}`;
  const png = await page.evaluate(async (url) => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(3, 6, 7);
    scene.add(sun);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = box.getSize(new THREE.Vector3());
    const k = 3.4 / size.y;
    gltf.scene.scale.setScalar(k);
    const b2 = new THREE.Box3().setFromObject(gltf.scene);
    gltf.scene.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
    scene.add(gltf.scene);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.5, 60);
    cam.position.set(0, 2.0, 8.4);
    cam.lookAt(0, 1.7, 0);
    r.render(scene, cam);
    const out = canvas.toDataURL('image/png');
    r.dispose();
    r.forceContextLoss();
    return out;
  }, url);
  const buf = Buffer.from(png.split(',')[1], 'base64');
  writeFileSync(join(OUT, `${id}.png`), buf);
  console.log('thumb', id, (buf.length / 1024).toFixed(0), 'KB');
}
await browser.close();
