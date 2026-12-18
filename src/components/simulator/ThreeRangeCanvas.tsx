import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crosshair, RotateCcw } from 'lucide-react';
import { createSeededRng, getDistanceMeters } from '../../engines/virtualTesting/simulationEngine';
import type {
  SensitivityProfile,
  SensitivityValues,
  SimScenarioConfig,
  SimulationTrialMetric,
  SimWeaponSpec
} from '../../types';

interface ThreeRangeCanvasProps {
  running: boolean;
  scenario: SimScenarioConfig;
  sensitivityProfile: SensitivityProfile;
  scopeKey: keyof SensitivityValues;
  weapon: SimWeaponSpec;
  onManualTrial: (trial: SimulationTrialMetric) => void;
}

interface TargetActor {
  id: number;
  group: THREE.Group;
  headMesh: THREE.Mesh;
  bodyMesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  elevationY: number;
  phase: number;
  strafeAmp: number;
}

const SCOPE_FOV: Record<keyof SensitivityValues, number> = {
  general: 72,
  redDot: 56,
  scope2x: 40,
  scope4x: 26,
  sniperScope: 18,
  freeLook: 72
};

export const ThreeRangeCanvas: React.FC<ThreeRangeCanvasProps> = ({
  running,
  scenario,
  sensitivityProfile,
  scopeKey,
  weapon,
  onManualTrial
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const targetsRef = useRef<TargetActor[]>([]);
  const yawPitchRef = useRef({ yaw: 0, pitch: 0.03 });
  const dragPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const dragStartTimeRef = useRef<number>(performance.now());
  const trialCounterRef = useRef(0);

  const [dragTrail, setDragTrail] = useState<{ x: number; y: number }[]>([]);
  const [feedbackBanner, setFeedbackBanner] = useState<string>('Drag viewport & tap FIRE to test head alignment');
  const [headAlignedNow, setHeadAlignedNow] = useState(false);

  const scenarioRef = useRef(scenario);
  scenarioRef.current = scenario;
  const runningRef = useRef(running);
  runningRef.current = running;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07080b');
    scene.fog = new THREE.Fog('#07080b', 20, 75);

    const camera = new THREE.PerspectiveCamera(SCOPE_FOV[scopeKey], width / height, 0.1, 150);
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.65, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Tactical lights & floor grid
    scene.add(new THREE.AmbientLight('#b8c4e0', 0.85));
    const dirLight = new THREE.DirectionalLight('#ffffff', 1.1);
    dirLight.position.set(8, 18, 10);
    scene.add(dirLight);

    const grid = new THREE.GridHelper(90, 45, '#00e5ff', '#1b2232');
    grid.position.set(0, 0, -25);
    scene.add(grid);

    // Distance reference lines (8m, 20m, 38m)
    const rng = createSeededRng(scenario.seed);
    const actors: TargetActor[] = [];

    const headGeo = new THREE.SphereGeometry(0.19, 16, 16);
    const bodyGeo = new THREE.BoxGeometry(0.56, 0.88, 0.34);
    const legGeo = new THREE.BoxGeometry(0.42, 0.62, 0.28);
    const platGeo = new THREE.BoxGeometry(1.8, 0.4, 1.4);

    for (let i = 0; i < scenario.targetCount; i += 1) {
      const group = new THREE.Group();
      const headMat = new THREE.MeshStandardMaterial({
        color: '#ff2a4b',
        emissive: '#550918',
        roughness: 0.35
      });
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 });
      const legMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 });

      const legMesh = new THREE.Mesh(legGeo, legMat);
      legMesh.position.y = 0.31;
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = 1.06;
      const headMesh = new THREE.Mesh(headGeo, headMat);
      headMesh.position.y = 1.7;

      group.add(legMesh, bodyMesh, headMesh);

      const dist = getDistanceMeters(scenario.distanceBand, rng);
      const spreadX = (i - (scenario.targetCount - 1) / 2) * 3.4 + (rng() - 0.5) * 1.2;
      const elev = scenario.movementMode === 'ELEVATION_JUMP_CROUCH' && i % 2 === 1 ? 0.9 : 0;

      if (elev > 0) {
        const plat = new THREE.Mesh(
          platGeo,
          new THREE.MeshStandardMaterial({ color: '#162032', roughness: 0.7 })
        );
        plat.position.set(spreadX, elev * 0.5, -dist);
        scene.add(plat);
      }

      group.position.set(spreadX, elev, -dist);
      scene.add(group);

      actors.push({
        id: i,
        group,
        headMesh,
        bodyMesh,
        baseX: spreadX,
        baseZ: -dist,
        elevationY: elev,
        phase: rng() * Math.PI * 2,
        strafeAmp: 1.5 + rng() * 1.6
      });
    }
    targetsRef.current = actors;

    const handleResize = () => {
      if (!container) return;
      const nw = Math.max(300, container.clientWidth);
      const nh = Math.max(240, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let rafId = 0;
    const startTime = performance.now();
    const headWorld = new THREE.Vector3();

    const animate = (now: number) => {
      const t = (now - startTime) / 1000;
      const cfg = scenarioRef.current;

      if (runningRef.current) {
        for (const a of targetsRef.current) {
          const spd = cfg.targetSpeedMultiplier;
          if (cfg.movementMode === 'STRAFE_LEFT_RIGHT' || cfg.movementMode === 'MIXED_COMBAT') {
            a.group.position.x = a.baseX + Math.sin(t * spd * 1.6 + a.phase) * a.strafeAmp;
          }
          if (cfg.movementMode === 'APPROACH_RETREAT' || cfg.movementMode === 'MIXED_COMBAT') {
            a.group.position.z = Math.min(
              -5,
              a.baseZ + Math.cos(t * spd * 1.1 + a.phase) * 3.0
            );
          }
          if (cfg.movementMode === 'ELEVATION_JUMP_CROUCH' || cfg.movementMode === 'MIXED_COMBAT') {
            const wave = Math.sin(t * spd * 2.4 + a.phase);
            a.group.position.y = a.elevationY + Math.max(0, wave) * 0.72;
            const crouchScale = wave < -0.55 ? 0.76 : 1;
            a.group.scale.y = crouchScale;
          }
        }
        if (cfg.playerMoving) {
          camera.position.x = Math.sin(t * 2.2) * 1.15;
        } else {
          camera.position.x = 0;
        }
      }

      camera.rotation.y = yawPitchRef.current.yaw;
      camera.rotation.x = yawPitchRef.current.pitch;
      camera.updateMatrixWorld();

      // Live head-alignment check for crosshair feedback
      let aligned = false;
      for (const a of targetsRef.current) {
        a.headMesh.getWorldPosition(headWorld);
        const local = headWorld.clone().applyMatrix4(camera.matrixWorldInverse);
        if (local.z < 0) {
          const degX = Math.atan2(local.x, -local.z) * (180 / Math.PI);
          const degY = Math.atan2(local.y, -local.z) * (180 / Math.PI);
          if (Math.hypot(degX, degY) <= 1.25) {
            aligned = true;
            break;
          }
        }
      }
      setHeadAlignedNow(aligned);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      headGeo.dispose();
      bodyGeo.dispose();
      legGeo.dispose();
      platGeo.dispose();
      renderer.dispose();
    };
  }, [scenario.seed, scenario.targetCount, scenario.distanceBand, scenario.movementMode]);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = SCOPE_FOV[scopeKey];
      cameraRef.current.updateProjectionMatrix();
    }
  }, [scopeKey]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    dragStartTimeRef.current = performance.now();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragTrail([{ x: e.clientX - rect.left, y: e.clientY - rect.top }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragPointerRef.current || dragPointerRef.current.id !== e.pointerId) return;
    const dx = e.clientX - dragPointerRef.current.x;
    const dy = e.clientY - dragPointerRef.current.y;
    dragPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };

    const sensVal = sensitivityProfile.values[scopeKey];
    const sensFactor = (0.25 + (sensVal / sensitivityProfile.scaleMax) * 1.45) * 0.0022;

    yawPitchRef.current.yaw -= dx * sensFactor;
    yawPitchRef.current.pitch = Math.max(
      -0.65,
      Math.min(0.65, yawPitchRef.current.pitch - dy * sensFactor)
    );

    const rect = e.currentTarget.getBoundingClientRect();
    setDragTrail((prev) => [...prev.slice(-26), { x: e.clientX - rect.left, y: e.clientY - rect.top }]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current?.id === e.pointerId) {
      dragPointerRef.current = null;
    }
  };

  const handleFire = () => {
    const camera = cameraRef.current;
    if (!camera || targetsRef.current.length === 0) return;

    camera.updateMatrixWorld();
    const headWorld = new THREE.Vector3();
    let bestDev = Number.POSITIVE_INFINITY;
    let bestAboveDeg = 0;

    for (const actor of targetsRef.current) {
      actor.headMesh.getWorldPosition(headWorld);
      const local = headWorld.clone().applyMatrix4(camera.matrixWorldInverse);
      if (local.z >= 0) continue;
      const errX = Math.atan2(local.x, -local.z) * (180 / Math.PI);
      const errY = Math.atan2(local.y, -local.z) * (180 / Math.PI);
      const dev = Math.hypot(errX, errY);
      if (dev < bestDev) {
        bestDev = dev;
        bestAboveDeg = -errY; // positive = crosshair above target head
      }
    }

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const headHit =
      raycaster.intersectObjects(targetsRef.current.map((t) => t.headMesh), false).length > 0;
    const bodyHit =
      raycaster.intersectObjects(targetsRef.current.map((t) => t.bodyMesh), false).length > 0;

    const jitter = (Math.random() * 2 - 1) * scenario.network.jitterMs;
    const effectivePingMs = Math.max(0, Math.round(scenario.network.latencyMs + jitter));
    const dropped = Math.random() * 100 < scenario.network.packetLossPct;

    const overshootDeg = bestAboveDeg > 0 ? Number(bestAboveDeg.toFixed(2)) : 0;
    const undershootDeg = bestAboveDeg < 0 ? Number(Math.abs(bestAboveDeg).toFixed(2)) : 0;
    const acqMs = Math.max(80, Math.round(performance.now() - dragStartTimeRef.current));

    trialCounterRef.current += 1;
    const trial: SimulationTrialMetric = {
      trialIndex: trialCounterRef.current,
      acquisitionTimeMs: acqMs,
      aimDeviationDeg: Number((Number.isFinite(bestDev) ? bestDev : 15).toFixed(2)),
      overshootDeg,
      undershootDeg,
      correctionCount: headHit ? 0 : 1,
      headAligned: headHit || bestDev <= 1.15,
      firstShotHit: (headHit || bodyHit) && !dropped,
      droppedByPacketLoss: dropped,
      effectivePingMs
    };

    // Simulate weapon recoil kick on camera
    yawPitchRef.current.pitch = Math.min(0.65, yawPitchRef.current.pitch + weapon.recoilKickFactor * 0.018);

    window.setTimeout(() => {
      if (dropped) {
        setFeedbackBanner(`PACKET DROPPED (${effectivePingMs} ms simulated RTT)`);
      } else if (trial.headAligned) {
        setFeedbackBanner(`HEAD ALIGNED! (${effectivePingMs} ms RTT • dev ${trial.aimDeviationDeg}°)`);
      } else if (bodyHit) {
        setFeedbackBanner(`BODY HIT — Undershot by ${undershootDeg}° (${effectivePingMs} ms RTT)`);
      } else if (overshootDeg > undershootDeg) {
        setFeedbackBanner(`OVERSHOT above head by ${overshootDeg}° (${effectivePingMs} ms RTT)`);
      } else {
        setFeedbackBanner(`UNDERSHOT below head by ${undershootDeg}° (${effectivePingMs} ms RTT)`);
      }
      onManualTrial(trial);
    }, Math.min(300, effectivePingMs));
  };

  const handleRecenter = () => {
    yawPitchRef.current = { yaw: 0, pitch: 0.03 };
    setDragTrail([]);
    setFeedbackBanner('Camera centered');
  };

  const trailSvg =
    dragTrail.length > 1
      ? dragTrail.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';

  return (
    <div className="space-y-3">
      <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-lab-border bg-lab-bg sm:h-96">
        <div
          ref={mountRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="h-full w-full cursor-crosshair select-none"
        />

        {/* Drag Trail Overlay */}
        {trailSvg && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            <path d={trailSvg} stroke="#00e5ff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </svg>
        )}

        {/* Center Crosshair */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors ${
              headAlignedNow
                ? 'border-lab-red bg-lab-red/20 shadow-[0_0_12px_rgba(255,42,75,0.7)]'
                : 'border-lab-cyan/70'
            }`}
          >
            <div className={`h-1.5 w-1.5 rounded-full ${headAlignedNow ? 'bg-lab-red' : 'bg-white'}`} />
          </div>
        </div>

        {/* Top HUD Status */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded bg-black/75 px-2.5 py-1 font-mono text-[11px] text-white">
            {weapon.name} • {scopeKey} ({sensitivityProfile.values[scopeKey]}) • {scenario.network.latencyMs}ms
          </span>
          <span
            className={`rounded px-2.5 py-1 font-mono text-[11px] font-semibold ${
              headAlignedNow ? 'bg-lab-red/85 text-white' : 'bg-black/75 text-lab-cyan'
            }`}
          >
            {feedbackBanner}
          </span>
        </div>

        {/* On-Screen Controls for Phone */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex items-center gap-1 rounded-lg border border-lab-border bg-black/75 px-3 py-2 font-mono text-xs text-zinc-200 backdrop-blur"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Center
          </button>
          <button
            type="button"
            onClick={handleFire}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-lab-red bg-lab-red/85 px-5 py-3 font-mono text-xs font-bold text-white shadow-[0_0_20px_rgba(255,42,75,0.5)] active:scale-95"
          >
            <Crosshair className="h-4 w-4" /> FIRE
          </button>
        </div>
      </div>
    </div>
  );
};
