import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Arena } from "./Arena";
import { Doll, g, type Enemy } from "./Doll";
import { Combat, enableAudio } from "./Combat";
import { NoToneMapping, PCFShadowMap } from "three";
const heroes = ["Homelander", "Saul", "Patrick"],
  buttons = ["Punch", "Jump", "Duck", "Ability 1", "Ability 2"];
let serial = 0;
function spawn(hero = 1, x = 0, z = 0): Enemy {
  return {
    id: ++serial,
    hero,
    x,
    z,
    hp: 100,
    hit: 0,
    stun: 0,
    attack: -5,
    b: [],
  };
}
function Game({
  hero,
  list,
  reset,
}: {
  hero: number;
  list: Enemy[];
  reset: () => void;
}) {
  return (
    <Canvas
      shadows={{ type: PCFShadowMap }}
      dpr={[1, 1.65]}
      gl={{ antialias: true, toneMapping: NoToneMapping }}
    >
      <Suspense fallback={null}>
        <Physics colliders={false} numSolverIterations={9}>
          <Arena />
          <Combat hero={hero} reset={reset} />
          {list.map((e) => (
            <Doll key={e.id} e={e} />
          ))}
        </Physics>
      </Suspense>
    </Canvas>
  );
}
function input(key: string, down: boolean) {
  if (down) {
    if (g.hero === 2 && key === "Ability 1") enableAudio();
    g.active = true;
    g.actions.add(key);
    g.keys.add(key);
  } else g.keys.delete(key);
  if (key === "Duck") g.duck = down;
}
const shortcuts: Record<string, string> = {
  Space: "Jump",
  KeyQ: "Ability 1",
  KeyE: "Ability 2",
  KeyF: "Punch",
};
export default function App() {
  const [list, setList] = useState(() => [spawn()]),
    [hero, setHero] = useState(0),
    [hp, setHP] = useState(100),
    [joy, setJoy] = useState<number[] | null>(null),
    touches = useRef(
      new Map<
        number,
        { x: number; y: number; stick: boolean; start: number; moved: number }
      >(),
    ).current;
  g.hpChange = setHP;
  function reset() {
    g.active = false;
    g.pos.set(0, 1.96, 3.65);
    g.yaw = 0;
    g.pitch = -0.21;
    g.hp = 100;
    setHP(100);
    setList([spawn((hero + 1) % 3)]);
    g.actions.clear();
  }
  function add() {
    if (list.filter((e) => e.hp > 0).length >= 9) return;
    let x = 0,
      z = 0;
    for (let i = 0; i < 24; i++) {
      x = Math.max(
        -4,
        Math.min(
          4,
          g.pos.x -
            Math.sin(g.yaw) * 3.5 +
            Math.cos(g.yaw) * (i ? Math.random() * 6 - 3 : 1.55),
        ),
      );
      z = Math.max(
        -4,
        Math.min(
          4,
          g.pos.z -
            Math.cos(g.yaw) * 3.5 -
            Math.sin(g.yaw) * (i ? Math.random() * 6 - 3 : 1.55),
        ),
      );
      if (
        list.every(
          (e) =>
            !e.b[0] ||
            Math.hypot(x - e.b[0].translation().x, z - e.b[0].translation().z) >
              1,
        )
      )
        break;
    }
    setList([
      ...list.filter((e) => e.hp > 0 || g.t - e.hit < 3.5),
      spawn((list.length + 1) % 3, x, z),
    ]);
    g.active = true;
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (
        shortcuts[e.code] ||
        ["KeyW", "KeyS", "KeyD", "KeyA", "KeyC", "ControlLeft"].includes(e.code)
      ) {
        e.preventDefault();
        input(shortcuts[e.code] || e.code, e.type === "keydown");
      }
    }
    function blur() {
      g.keys.clear();
      g.stick = [0, 0];
      g.duck = false;
      setJoy(null);
      touches.clear();
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, [touches]);
  return (
    <main onContextMenu={(e) => e.preventDefault()}>
      <Game hero={hero} list={list} reset={reset} />
      <div
        className="surface"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const stick =
            e.pointerType !== "mouse" &&
            e.clientX < innerWidth / 2 &&
            e.clientY > innerHeight / 2;
          touches.set(e.pointerId, {
            x: e.clientX,
            y: e.clientY,
            stick,
            start: performance.now(),
            moved: 0,
          });
          if (stick) setJoy([e.clientX, e.clientY, 0, 0]);
        }}
        onPointerMove={(e) => {
          const a = touches.get(e.pointerId);
          if (!a) return;
          let x = e.clientX - a.x,
            y = e.clientY - a.y;
          if (a.stick) {
            const d = Math.max(46, Math.hypot(x, y));
            g.stick = [x / d, y / d];
            setJoy([a.x, a.y, (x / d) * 35, (y / d) * 35]);
            g.active = true;
          } else {
            g.yaw -= x * 0.004;
            g.pitch = Math.max(-1.22, Math.min(1.16, g.pitch - y * 0.0036));
            a.x = e.clientX;
            a.y = e.clientY;
            a.moved += Math.abs(x) + Math.abs(y);
          }
        }}
        onLostPointerCapture={(e) => {
          const a = touches.get(e.pointerId);
          if (!a) return;
          if (a.stick) {
            g.stick = [0, 0];
            setJoy(null);
          } else if (a.moved < 6 && performance.now() - a.start < 330) {
            input("Punch", true);
            input("Punch", false);
          }
          touches.delete(e.pointerId);
        }}
      />
      {joy && (
        <div className="joy" style={{ left: joy[0], top: joy[1] }}>
          <i style={{ transform: `translate(${joy[2]}px,${joy[3]}px)` }} />
        </div>
      )}
      <header>
        <div className="glass health">
          HP{" "}
          <span>
            <i style={{ width: hp + "%" }} />
          </span>
          {hp}
        </div>
        <nav className="glass">
          {heroes.map((name, i) => (
            <button
              key={name}
              aria-pressed={hero === i}
              onClick={() => {
                g.hero = i;
                setHero(i);
              }}
            >
              {name}
            </button>
          ))}
        </nav>
        <button className="glass enemy" onClick={add}>
          + Enemy
        </button>
      </header>
      <aside>
        {buttons.map((b, i) => (
          <button
            key={b}
            className={"glass act b" + i}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input(b, true);
            }}
            onLostPointerCapture={() => input(b, false)}
          >
            {b}
          </button>
        ))}
      </aside>
    </main>
  );
}
