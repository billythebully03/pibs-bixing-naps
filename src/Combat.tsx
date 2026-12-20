import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useBeforePhysicsStep } from "@react-three/rapier";
import * as T from "three";
import { g, damage, type Enemy } from "./Doll";
import { Glove } from "./Models";
const V = T.Vector3,
  clamp = T.MathUtils.clamp;

function state() {
  return { jump: 0, vy: 0, duck: 0, hand: -1, attack: -2, reset: -1, sway: 0 };
}

export function Combat({ hero, reset }: { hero: number; reset: () => void }) {
  const s = useRef(state()).current,
    view = useRef<T.Group>(null!),
    hands = useRef<T.Group>(null!),
    dust = useRef<T.InstancedMesh>(null!);

  useBeforePhysicsStep(() => {
    const t = (g.t += 1 / 60),
      k = g.keys,
      action = (name: string) => g.actions.delete(name),
      forward = new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw)),
      right = new V(-forward.z, 0, forward.x),
      look = forward.clone().multiplyScalar(Math.cos(g.pitch));
    look.y = Math.sin(g.pitch);

    if (g.hp <= 0) {
      if (s.reset < 0) s.reset = t + 1.45;
      g.pos.y = Math.max(0.23, g.pos.y - 0.067);
      if (t > s.reset) {
        Object.assign(s, state());
        reset();
      }
      return;
    }
    if (action("Jump") && s.jump <= 0.01) s.vy = 5.2;
    s.vy -= 14 / 60;
    s.jump = Math.max(0, s.jump + s.vy / 60);
    if (!s.jump) s.vy = 0;
    s.duck +=
      ((g.duck || k.has("KeyC") || k.has("ControlLeft") ? 1 : 0) - s.duck) *
      0.28;
    const move = forward
      .clone()
      .multiplyScalar(+k.has("KeyW") - +k.has("KeyS") - g.stick[1])
      .addScaledVector(right, +k.has("KeyD") - +k.has("KeyA") + g.stick[0])
      .clampLength(0, 1);
    s.sway += move.length() * 0.16;
    g.pos.addScaledVector(move, (3.6 - 1.9 * s.duck) / 60);
    g.pos.y = 1.96 + s.jump - s.duck * 0.73 + 0.021 * Math.sin(s.sway);

    let target: Enemy | undefined,
      best = Infinity,
      distance = Infinity;
    for (const e of g.enemies) {
      if (e.hp <= 0 || !e.b[1]) continue;
      const delta = new V().copy(e.b[1].translation()).sub(g.pos),
        d = delta.length(),
        dot = delta.clone().normalize().dot(look),
        score = d * (2 - dot) + 6 * (1 - dot);
      if (dot > 0.55 && score < best) {
        target = e;
        best = score;
        distance = d;
      }
      const horizontal = new V().copy(e.b[0].translation()).sub(g.pos);
      horizontal.y = 0;
      if (horizontal.length() < 0.9)
        g.pos.addScaledVector(horizontal.normalize(), -0.035);
    }
    g.pos.x = clamp(g.pos.x, -4.68, 4.68);
    g.pos.z = clamp(g.pos.z, -4.68, 4.68);
    const firing = action("Punch") || k.has("Punch");
    if (firing && t > s.attack + 0.43) {
      s.attack = t;
      s.hand *= -1;
      if (target && distance < 2.28) {
        const head = new V().copy(target.b[2].translation()),
          torso = new V().copy(target.b[1].translation()),
          punchPoint = g.pos.clone().addScaledVector(forward, 1.12);
        punchPoint.y -= 0.28;
        const part = punchPoint.distanceTo(head) < punchPoint.distanceTo(torso) ? 2 : 1;
        const impulse = forward
          .clone()
          .multiplyScalar(3.7)
          .add(new V(0, part === 2 ? 1.15 : 0.57, 0));
        damage(target, part === 2 ? 27 : 23, impulse, 0.26, part);
        g.shake = t + 0.12;
        g.pos.addScaledVector(forward, 0.085);
      }
    }

    // The camera doubles as the player's simple hitbox: Duck lowers it enough
    // to let high NPC swings pass overhead, while Jump lifts it out of range.
    g.pos.x = clamp(g.pos.x, -4.68, 4.68);
    g.pos.z = clamp(g.pos.z, -4.68, 4.68);
  });

  useFrame(({ camera, size }, dt) => {
    const t = g.t,
      ratio = size.width / size.height,
      cam = camera as T.PerspectiveCamera,
      fov = ratio < 0.84 ? 68 : 58;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    camera.position.copy(g.pos);
    const shake = Math.max(0, Math.min(1, (g.shake - t) / 0.12));
    camera.position.x += Math.sin(t * 165) * 0.035 * shake;
    camera.position.y += Math.cos(t * 127) * 0.017 * shake;
    const punchLean = t - s.attack < 0.2
      ? Math.sin(Math.PI * clamp((t - s.attack) / 0.2, 0, 1)) * 0.028 * s.hand
      : 0;
    camera.rotation.set(g.pitch, g.yaw, punchLean, "YXZ");
    view.current.position.copy(camera.position);
    view.current.quaternion.copy(camera.quaternion);
    const w = Math.tan((fov * Math.PI) / 360),
      h = w * Math.min(1.66, ratio),
      scale = Math.min(0.83, h * 1.43);
    hands.current.children.forEach((a, i) => {
      const side = i * 2 - 1,
        phase = clamp((t - s.attack) / 0.3, 0, 1),
        hit = side === s.hand ? Math.sin(Math.PI * phase) : 0;
      a.position.set(
        side * h * (0.5 - 0.4 * hit),
        -w * ((ratio < 0.84 ? 0.472 : 0.515) - 0.36 * hit) +
          Math.sin(t * 2.6 + i) * 0.009,
        -0.635 - hit * 0.56,
      );
      a.scale.setScalar(scale);
      a.rotation.set(-0.68 - hit * 0.45, 0, side * 0.49, "ZXY");
    });
    const obj = new T.Object3D();
    g.particles = g.particles.filter((x) => (x.life -= dt) > 0).slice(-160);
    dust.current.count = g.particles.length;
    g.particles.forEach(({ p, v, life }, i) => {
      v.y -= dt * 6;
      p.addScaledVector(v, dt);
      obj.position.copy(p);
      obj.scale.setScalar(life * 0.083);
      obj.updateMatrix();
      dust.current.setMatrixAt(i, obj.matrix);
    });
    dust.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={view}>
        <group ref={hands}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Glove id={hero} player />
            </group>
          ))}
        </group>
      </group>
      <instancedMesh
        ref={dust}
        args={[undefined, undefined, 160]}
        frustumCulled={false}
      >
        <icosahedronGeometry />
        <meshStandardMaterial
          flatShading
          emissive="#ff9b14"
          color="#ffdc47"
        />
      </instancedMesh>
    </>
  );
}
