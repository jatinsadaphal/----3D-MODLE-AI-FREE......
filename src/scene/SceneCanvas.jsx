import { Component, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { LITE } from './lib/device';
import World from './explore/World';
import Office from './explore/Office';
import Rig from './explore/Rig';
import Tags from './explore/Tags';
import Showroom, { BikeMarks } from './Showroom';
import LightingRig from './LightingRig';
import Pace, { pace } from './Pace';
import Stills from '../components/Stills';
import { useApp } from '../state/store';
import { uAO, rig } from './lib/materials';

const Q = new URLSearchParams(location.search);

// Full effects (contact shadows, glow round the LED strips) on computers, plain rendering on phones. If a machine cannot keep
// up, quality steps down by itself: a lower resolution first, then no contact shadows, then lower still.
function Quality({ level, setLevel }) {
  const n = useRef({ t: 0, f: 0, slow: 0 }),
    setDpr = useThree((s) => s.setDpr);
  // for recording the site at a higher resolution than a screen has
  useEffect(() => {
    if (Q.has('debug')) window.__dpr = setDpr;
  }, [setDpr]);
  useFrame((_, dt) => {
    const c = n.current;
    if (!useApp.getState().ready || document.hidden || dt > 0.3 || pace.resting || Q.has('fixed')) {
      c.t = c.f = 0;
      return;
    }
    c.t += dt;
    c.f++;
    if (c.t < 1.5) return;
    const fps = c.f / c.t;
    c.t = c.f = 0;
    if (fps > (level > 1 ? 34 : 27)) {
      c.slow = 0;
      return;
    }
    if (++c.slow < 2) return;
    c.slow = 0;
    // Only steps that need no new materials: building those again would freeze the page on just the machines that struggle
    if (level === 2) {
      setDpr(Math.min(devicePixelRatio, 1));
      setLevel(1.5);
    } else if (level === 1.5) setLevel(1);
    else if (level === 1) {
      setDpr(LITE ? Math.min(devicePixelRatio, 1.25) : 0.8);
      setLevel(0);
    } else if (level === 0) {
      setDpr(LITE ? 0.9 : 0.65);
      setLevel(-1);
    }
  });
  return null;
}
function Effects({ shade }) {
  const ao = useRef();
  // the extra pass for glass costs as much as the shadows themselves and makes no visible difference here
  useEffect(() => {
    if (!ao.current) return;
    ao.current.configuration.transparencyAware = true;
    ao.current.configuration.transparencyAware = false;
  }, [shade]);
  return (
    <EffectComposer multisampling={shade ? 4 : 0} enableNormalPass={false} frameBufferType={THREE.HalfFloatType}>
      {shade ? (
        <N8AO
          ref={ao}
          halfRes
          aoRadius={0.75}
          distanceFalloff={0.6}
          intensity={2.3}
          aoSamples={14}
          denoiseSamples={6}
          denoiseRadius={10}
        />
      ) : (
        <></>
      )}
      <Bloom mipmapBlur luminanceThreshold={1.15} luminanceSmoothing={0.25} intensity={0.55} radius={0.62} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
class Guard extends Component {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? <Stills /> : this.props.children;
  }
}

// asked once: can this browser draw 3D at all?
const able = (() => {
  if (Q.has('no3d')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();

export default function SceneCanvas() {
  return able ? <Live /> : <Stills />;
}
function Live() {
  const [level, setLevel] = useState(LITE || Q.has('lite') ? 1 : 2);
  const plain = LITE || Q.has('lite'); // phones never use the effects
  uAO.value = !plain && level > 1 ? 0.55 : 1;
  rig.glowK = plain ? 0.3 : 1;
  rig.quality = plain ? 0 : level;
  return (
    <Guard>
      <Canvas
        className="!absolute inset-0"
        frameloop="never"
        shadows="percentage"
        dpr={[1, 1.5]}
        camera={{ fov: 38, near: 0.5, far: 1600, position: [0, 60, 60] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.9,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => useApp.setState({ broken: 'lost' }), { once: true });
          gl.debug.checkShaderErrors = import.meta.env.DEV;
        }}
      >
        <Pace />
        <World />
        <Office />
        <Showroom />
        <BikeMarks />
        <Tags />
        <LightingRig />
        <Rig />
        <Quality level={level} setLevel={setLevel} />
        {!plain && <Effects shade={level > 1} />}
      </Canvas>
    </Guard>
  );
}
