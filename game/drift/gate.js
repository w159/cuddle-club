// The Star Island side of the Drift: once all 50 Star Lights are home, a cloud boat waits at the end of the pier.
import './icons.js';
import { PLACES } from '../world/layout.js';
import { iconSprite, beam } from '../world/things.js';
import { panelOpen, toast } from '../ui/kit.js';
import { talking } from '../ui/hud.js';
import { save } from '../save.js';
import { sfx, speak } from '../audio.js';
import { A } from '../app.js';
import { cloudBoat } from './things.js';
import { D, isOpen } from './state.js';
import { N } from './lines.js';
import { U } from '../gfx/core.js';
import { height, waveUp } from '../physics/waves.js';

const AT = [PLACES.pier[0] + 4.6, PLACES.pier[1] + 12], UP = { x: 0, y: 1, z: 0 }; let boat = null, busy = false;
export function gate(g) {
  if (boat || !isOpen()) return; const d = D(), W = g.W; boat = cloudBoat(); boat.position.set(AT[0], 0.55, AT[1]); boat.rotation.y = 0.25; g.scene.add(boat); const mark = iconSprite('whale', 1.6); mark.position.set(AT[0], 8, AT[1]); g.scene.add(mark); const ray = beam('#b9a8ff', 0.9, 40); ray.position.set(AT[0], 0.5, AT[1]); g.scene.add(ray);
  W.spot({ x: PLACES.pier[0] + 0.9, z: PLACES.pier[1] + 11.4, y: 1.6, r: 3.4, h: 4, first: 1, icon: 'boat', label: 'Sail to the Drift', act: () => go(g) }); const real = W.update.bind(W); let t = 0; W.update = (dt, f, c) => { real(dt, f, c); t += dt; const w = waveUp(AT[0], AT[1], U.time.value, 3, UP); boat.position.y = 0.55 + height(AT[0], AT[1], U.time.value, 3); boat.rotation.z = -w.x * 0.7; boat.rotation.x = w.z * 0.7; mark.position.y = 7.6 + Math.sin(t * 2) * 0.25; ray.visible = !D().seen.intro; if (!d.seen.boat && t > 3 && g.mode === 'play' && !g.act && !panelOpen() && !talking() && !A.stage) news(g); };
  g.sail = () => go(g); g.boatGoal = () => D().done ? null : { x: PLACES.pier[0] + 0.9, y: 1.6, z: PLACES.pier[1] + 11.4, text: 'A cloud boat is at the pier' };
}
async function news(g) { D().seen.boat = 1; save(true); const [x, z] = PLACES.lighthouse, y = g.W.T.height(x, z); g.hold(true); sfx.sparkle(); speak(N.boat1[0]); await g.look([x + 24, y + 10, z + 30], [x, y + 16, z], 5, null, 2); speak(N.boat2[0]); await g.look([AT[0] + 9, 5, AT[1] + 13], [AT[0], 2.6, AT[1]], 5.2, () => { if (Math.random() < 0.3) g.fx.sparkle(AT[0] + (Math.random() - 0.5) * 5, 2 + Math.random() * 5, AT[1] + (Math.random() - 0.5) * 5, 1); }, 1.6); toast('A cloud boat is at the pier!', 'boat', 3200); g.goalT = 0; }
export async function go(g) { if (busy || !isOpen()) return; busy = true; try { g.hold(true); g.input.release(); sfx.whoosh(); D().seen.boat = 1; const m = await import('./drift.js'); await m.sail(g); } catch (e) { console.error(e); toast('The boat cannot sail right now. Try again soon.', 'boat'); A.away = null; if (A.stage) await A.setStage(null); g.hold(false); } busy = false; }
