// The hall seen from under its own floor: drawn small, softened by the floor's roughness when it is read back. Walls, lights and
// motorcycles are in it; loose things on shelves are not worth the time.
import * as THREE from 'three';
import { light } from './surfaces';

const LAYER = 3,
  BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Mirror {
  constructor(root, scene, y) {
    this.y = y;
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(LAYER);
    this.cam.matrixAutoUpdate = false;
    this.rt = new THREE.WebGLRenderTarget(1024, 576, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    light.uMirror.value = this.rt.texture;
    root.traverse((o) => {
      if (o.isMesh && !o.userData.loose && !o.userData.floor) o.layers.enable(LAYER);
    });
    // the same lamps, or every surface would need a second set of shaders
    scene.traverse((o) => o.isLight && o.layers.enable(LAYER));
    this.flip = new THREE.Matrix4();
    this.clear = new THREE.Color();
  }
  // y = the level that mirrors: the floor, or the top of the stand somebody is looking at
  draw(gl, scene, camera, y) {
    light.uMirrorK.value = light.uTopK.value = 0;
    if (y === null || camera.position.y < y + 0.05) return;
    (y > this.y + 0.01 ? light.uTopK : light.uMirrorK).value = 1;
    this.flip.makeScale(1, -1, 1).setPosition(0, 2 * y, 0);
    const c = this.cam,
      { width, height } = gl.domElement;
    const h = Math.round((1024 * height) / width / 8) * 8;
    if (Math.abs(this.rt.height - h) > 8) this.rt.setSize(1024, h);
    camera.updateMatrixWorld();
    // reflect the camera itself; its picture comes out upside down, which the lookup below undoes by itself
    c.matrixWorld.multiplyMatrices(this.flip, camera.matrixWorld);
    c.matrixWorld.scale(FLIP);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // nothing under the floor may show: tilt the near plane onto it
    plane.set(up, -y - 0.004).applyMatrix4(c.matrixWorldInverse);
    v4.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = c.projectionMatrix.elements;
    q.x = (Math.sign(v4.x) + e[8]) / e[0];
    q.y = (Math.sign(v4.y) + e[9]) / e[5];
    q.z = -1;
    q.w = (1 + e[10]) / e[14];
    v4.multiplyScalar(2 / v4.dot(q));
    e[2] = v4.x;
    e[6] = v4.y;
    e[10] = v4.z + 1;
    e[14] = v4.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    light.uMirrorM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);

    const rt = gl.getRenderTarget(),
      auto = gl.shadowMap.autoUpdate,
      need = gl.shadowMap.needsUpdate,
      a = gl.getClearAlpha();
    gl.getClearColor(this.clear);
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = false;
    gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(this.rt);
    gl.clear();
    gl.render(scene, c);
    gl.setRenderTarget(rt);
    gl.setClearColor(this.clear, a);
    gl.shadowMap.autoUpdate = auto;
    gl.shadowMap.needsUpdate = need;
  }
}
const FLIP = new THREE.Vector3(1, -1, 1),
  up = new THREE.Vector3(0, 1, 0),
  plane = new THREE.Plane(),
  v4 = new THREE.Vector4(),
  q = new THREE.Vector4();
