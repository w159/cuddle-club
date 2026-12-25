// Is there a graphics chip at all? Safari's engine does not say, so it is asked to do sums for a moment. A chip, also that of an old iPad, is done
// in a few milliseconds; a computer that has to draw by hand needs a hundred or more. Only that second kind gets the plainest picture from the start.
import * as THREE from '../vendor/three.js';
export const LIMIT = 45; // milliseconds. The chip in a ten year old laptop needs about ten
let known = null;
export function handDrawn(r) {
  if (known !== null) return known; const g = r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); if (e && /swiftshader|llvmpipe|software|basic render/i.test(String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)))) return known = true;
  if (g.getExtension('WEBGL_compressed_texture_pvrtc')) return known = false; // only the chips in iPhones and iPads know this kind of picture, so nothing has to be measured there
  const t = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'varying vec2 v; void main() { vec4 a = vec4( v, v.yx * 1.7 ); for ( int i = 0; i < 600; i ++ ) a = fract( a * a.yzwx * 1.31 + a.wxyz * 0.77 + 0.123 ); gl_FragColor = a; }' }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), px = new Uint8Array(4); o.frustumCulled = false; s.add(o);
  let best = Infinity; try { r.setRenderTarget(t); for (let i = 0; i < 4 && best > LIMIT; i++) { const a = performance.now(); r.render(s, c); r.readRenderTargetPixels(t, 0, 0, 1, 1, px); if (i) best = Math.min(best, performance.now() - a); } } catch (x) { best = 0; } // the first time also counts putting the program together, so it says nothing
  r.setRenderTarget(null); t.dispose(); m.dispose(); o.geometry.dispose(); handDrawn.ms = Math.round(best); return known = best > LIMIT;
}
