// What the long leaning glass shows: the building's own lounge, terrace and far wing, drawn once more from behind the glass.
import * as THREE from 'three';
import data from '../building/data.json';
import { sheen } from './surfaces';

const LAYER = 4,
  BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
  FLIP = new THREE.Vector3(1, -1, 1);
const LEAN = 0.2233,
  N = new THREE.Vector3(1, LEAN, 0).normalize(),
  AT = new THREE.Vector3(3.65 - data.spec.LEDGE, data.spec.BELLY, 0);

export class PlaneMirror {
  constructor(root, scene) {
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(LAYER);
    this.cam.matrixAutoUpdate = false;
    this.rt = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType });
    sheen.uShow.value = this.rt.texture;
    root.traverse((o) => {
      if (o.isMesh && !o.userData.loose && !/sheen|pane/.test(o.material.name) && !/^(site|park|f\d)/.test(o.name))
        o.layers.enable(LAYER);
    });
    scene.traverse((o) => o.isLight && o.layers.enable(LAYER));
    const d = -N.dot(AT);
    this.plane = new THREE.Plane(N.clone(), d);
    const { x, y, z } = N;
    this.flip = new THREE.Matrix4().set(
      1 - 2 * x * x,
      -2 * x * y,
      -2 * x * z,
      -2 * x * d,
      -2 * x * y,
      1 - 2 * y * y,
      -2 * y * z,
      -2 * y * d,
      -2 * x * z,
      -2 * y * z,
      1 - 2 * z * z,
      -2 * z * d,
      0,
      0,
      0,
      1,
    );
    this.clear = new THREE.Color();
    this.v4 = new THREE.Vector4();
    this.q = new THREE.Vector4();
    this.p = new THREE.Plane();
  }
  draw(gl, scene, camera, on) {
    sheen.uShowK.value = 0;
    if (!on || this.plane.distanceToPoint(camera.position) < 0.5) return;
    sheen.uShowK.value = 1;
    const c = this.cam,
      { width, height } = gl.domElement,
      h = Math.round((1024 * height) / width / 8) * 8;
    if (Math.abs(this.rt.height - h) > 8) this.rt.setSize(1024, h);
    camera.updateMatrixWorld();
    c.matrixWorld.multiplyMatrices(this.flip, camera.matrixWorld);
    c.matrixWorld.scale(FLIP);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    this.p.copy(this.plane).applyMatrix4(c.matrixWorldInverse);
    const { v4, q } = this,
      e = c.projectionMatrix.elements;
    v4.set(this.p.normal.x, this.p.normal.y, this.p.normal.z, this.p.constant);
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
    sheen.uShowM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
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
