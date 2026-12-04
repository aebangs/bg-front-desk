import { Camera, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ThemeMode } from '../lib/firestoreSync';
import { Delivery, Room, Visitor } from '../types/frontdesk';

interface Lobby3DViewProps {
  rooms: Room[];
  visitors: Visitor[];
  deliveries: Delivery[];
  theme: ThemeMode;
  onNavigateZone: (view: 'visitors' | 'deliveries' | 'rooms') => void;
}

type CameraPresetId = 'overview' | 'desk' | 'rooms' | 'mailroom';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'overview', label: 'Lobby Overview', position: [12, 8.5, 14], target: [0, 1.1, 0] },
  { id: 'desk', label: 'Reception Desk', position: [3.2, 3.4, 6.2], target: [0, 1.15, 0.2] },
  { id: 'rooms', label: 'Conference Wing', position: [-6.5, 5.2, 7.5], target: [-6.5, 1.3, -2.5] },
  { id: 'mailroom', label: 'Mailroom Bays', position: [7.8, 4.2, 6.8], target: [6.8, 1.4, -2.5] },
];

function createFloorTileTexture(isDark: boolean, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isDark ? '#111827' : '#f1f5f9';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone tile grid
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 2;
  const step = 128;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle aggregate speckles
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.035)';
  for (let i = 0; i < 320; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

function createBgEmblemTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(42, 68, 120, 120);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('bg', 62, 130);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 40px sans-serif';
  ctx.fillText('Front Desk', 188, 114);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px monospace';
  ctx.fillText('RECEPTION · MAILROOM', 188, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getRoomStatusHex(status: Room['status']): number {
  if (status === 'Available') return 0x10b981;
  if (status === 'Occupied') return 0xd97706;
  if (status === 'Reserved') return 0x2563eb;
  return 0xdc2626;
}

export function Lobby3DView({
  rooms,
  visitors,
  deliveries,
  theme,
  onNavigateZone,
}: Lobby3DViewProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({ rooms, visitors, deliveries, theme });
  stateRef.current = { rooms, visitors, deliveries, theme };

  const presetRef = useRef<CameraPresetId>('overview');
  const transitionGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(12, 8.5, 14),
    target: new THREE.Vector3(0, 1.1, 0),
    active: false,
  });

  const autoOrbitRef = useRef(true);
  autoOrbitRef.current = autoOrbit;

  const sceneRefs = useRef<{
    requestRender: () => void;
    updateDynamicData: () => void;
  } | null>(null);

  const onSiteCount = visitors.filter((v) => v.status === 'Checked In').length;
  const expectedCount = visitors.filter((v) => v.status === 'Expected').length;
  const heldMailCount = deliveries.filter((d) => d.status !== 'Collected').length;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    const isSoftwareGl = /SwiftShader|llvmpipe|Mesa|Software/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 560);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const initialDark = stateRef.current.theme === 'dark';
    const skyColor = new THREE.Color(initialDark ? 0x0b1120 : 0xe2e8f0);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor.getHex(), 18, 48);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    track(envTarget);
    track(pmrem);

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 960) / (container.clientHeight || 560),
      0.1,
      100
    );
    camera.position.set(12, 8.5, 14);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.1, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 4.5;
    controls.maxDistance = 28;
    controls.update();

    // Lighting: warm directional key + cool sky/ground fill
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(9, 14, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.85);
    scene.add(hemiLight);

    const deskAccentLight = new THREE.PointLight(0x93c5fd, 1.1, 9);
    deskAccentLight.position.set(0, 2.8, 0.5);
    scene.add(deskAccentLight);

    // ---------------------------------------------------------------------
    // Floor & Grounding Contact Shadow
    // ---------------------------------------------------------------------
    let floorTex = track(createFloorTileTexture(initialDark, maxAniso));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.55,
        metalness: 0.06,
      })
    );
    const floorGeo = track(new THREE.PlaneGeometry(34, 26));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowTex = track(createContactShadowTexture());
    const contactMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );

    // ---------------------------------------------------------------------
    // 1. Hero Reception Desk Pavilion (Composite 9-part THREE.Group)
    // ---------------------------------------------------------------------
    const deskGroup = new THREE.Group();
    const walnutMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3f2e24, roughness: 0.58, metalness: 0.05 })
    );
    const stoneMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.08 })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 })
    );
    const darkSlateMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.25 })
    );
    const screenGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    );

    const deskContact = new THREE.Mesh(track(new THREE.PlaneGeometry(6.8, 3.2)), contactMat);
    deskContact.rotation.x = -Math.PI / 2;
    deskContact.position.y = 0.01;
    deskGroup.add(deskContact);

    // Plinth & main timber body
    const deskPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.14, 1.45)), darkSlateMat);
    deskPlinth.position.set(0, 0.07, 0);
    deskPlinth.castShadow = true;
    deskPlinth.receiveShadow = true;
    deskGroup.add(deskPlinth);

    const deskBody = new THREE.Mesh(track(new THREE.BoxGeometry(5.0, 0.92, 1.3)), walnutMat);
    deskBody.position.set(0, 0.6, 0);
    deskBody.castShadow = true;
    deskBody.receiveShadow = true;
    deskGroup.add(deskBody);

    // Architectural stone counter overhang
    const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(5.35, 0.12, 1.6)), stoneMat);
    counterTop.position.set(0, 1.12, 0.05);
    counterTop.castShadow = true;
    counterTop.receiveShadow = true;
    deskGroup.add(counterTop);

    // Brushed aluminum horizontal reveal strip
    const trimStrip = new THREE.Mesh(track(new THREE.BoxGeometry(5.06, 0.05, 1.36)), chromeMat);
    trimStrip.position.set(0, 1.03, 0);
    deskGroup.add(trimStrip);

    // Front emblem plaque with procedural bg logo CanvasTexture
    const emblemTex = track(createBgEmblemTexture(maxAniso));
    const emblemMat = track(
      new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.35, metalness: 0.15 })
    );
    const emblemBoard = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.72, 0.08)), emblemMat);
    emblemBoard.position.set(0, 0.62, 0.68);
    deskGroup.add(emblemBoard);

    // Dual receptionist workstation monitors + stands
    const monitorGeo = track(new THREE.BoxGeometry(0.68, 0.42, 0.04));
    const standGeo = track(new THREE.CylinderGeometry(0.03, 0.06, 0.24, 12));
    for (const xOffset of [-1.25, 1.25]) {
      const stand = new THREE.Mesh(standGeo, chromeMat);
      stand.position.set(xOffset, 1.28, -0.2);
      deskGroup.add(stand);

      const monitor = new THREE.Mesh(monitorGeo, screenGlowMat);
      monitor.position.set(xOffset, 1.48, -0.18);
      monitor.castShadow = true;
      deskGroup.add(monitor);
    }

    // Overhead suspended architectural light canopy
    const canopyBar = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.1, 0.55)), darkSlateMat);
    canopyBar.position.set(0, 3.15, 0);
    canopyBar.castShadow = true;
    deskGroup.add(canopyBar);

    const canopyDiffuserMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff7ed,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    const canopyDiffuser = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.5, 0.04, 0.38)),
      canopyDiffuserMat
    );
    canopyDiffuser.position.set(0, 3.09, 0);
    deskGroup.add(canopyDiffuser);

    scene.add(deskGroup);

    // ---------------------------------------------------------------------
    // 2. Conference Wing Glass Pods (3 Composite Rooms reflecting live RoomStatus)
    // ---------------------------------------------------------------------
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.32,
        roughness: 0.12,
        metalness: 0.05,
        transmission: 0.35,
      })
    );

    const roomStatusLights: { mat: THREE.MeshStandardMaterial; roomIndex: number }[] = [];

    for (let i = 0; i < 3; i++) {
      const podGroup = new THREE.Group();
      podGroup.position.set(-6.5, 0, -4.6 + i * 3.8);

      const podShadow = new THREE.Mesh(track(new THREE.PlaneGeometry(4.2, 3.4)), contactMat);
      podShadow.rotation.x = -Math.PI / 2;
      podShadow.position.y = 0.01;
      podGroup.add(podShadow);

      const podBase = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.1, 2.8)), darkSlateMat);
      podBase.position.y = 0.05;
      podBase.receiveShadow = true;
      podGroup.add(podBase);

      const podGlass = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 2.2, 2.6)), glassMat);
      podGlass.position.y = 1.2;
      podGroup.add(podGlass);

      const podRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.65, 0.14, 2.85)), darkSlateMat);
      podRoof.position.y = 2.35;
      podRoof.castShadow = true;
      podGroup.add(podRoof);

      // Conference table inside pod
      const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.08, 1.0)), walnutMat);
      tableTop.position.y = 0.78;
      tableTop.castShadow = true;
      podGroup.add(tableTop);

      // Status-linked beacon strip on roof front edge
      const statusMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        })
      );
      const statusStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.16, 2.4)), statusMat);
      statusStrip.position.set(1.75, 2.2, 0);
      podGroup.add(statusStrip);
      roomStatusLights.push({ mat: statusMat, roomIndex: i });

      scene.add(podGroup);
    }

    // ---------------------------------------------------------------------
    // 3. Mailroom Shelving & Parcel Bays (reflecting held deliveries)
    // ---------------------------------------------------------------------
    const mailGroup = new THREE.Group();
    mailGroup.position.set(6.8, 0, -2.5);

    const rackShadow = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 4.4)), contactMat);
    rackShadow.rotation.x = -Math.PI / 2;
    rackShadow.position.y = 0.01;
    mailGroup.add(rackShadow);

    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.75 })
    );
    const cartonMat = track(
      new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.85, metalness: 0.02 })
    );
    const urgentCartonMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.15 })
    );

    const postGeo = track(new THREE.BoxGeometry(0.1, 2.4, 0.1));
    for (const px of [-1.4, 1.4]) {
      for (const pz of [-0.6, 0.6]) {
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(px, 1.2, pz);
        post.castShadow = true;
        mailGroup.add(post);
      }
    }

    const shelfGeo = track(new THREE.BoxGeometry(2.9, 0.07, 1.3));
    for (const sy of [0.35, 1.15, 1.95]) {
      const shelf = new THREE.Mesh(shelfGeo, steelMat);
      shelf.position.y = sy;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      mailGroup.add(shelf);
    }

    const parcelMeshes: THREE.Mesh[] = [];
    const parcelGeo = track(new THREE.BoxGeometry(0.54, 0.42, 0.54));
    const parcelCoords: [number, number, number][] = [
      [-0.85, 0.6, -0.2],
      [-0.1, 0.6, 0.15],
      [0.75, 0.6, -0.1],
      [-0.7, 1.4, 0.1],
      [0.2, 1.4, -0.15],
      [0.85, 1.4, 0.15],
      [-0.4, 2.2, 0],
      [0.45, 2.2, -0.1],
    ];
    parcelCoords.forEach(([x, y, z], idx) => {
      const parcel = new THREE.Mesh(parcelGeo, idx < 2 ? urgentCartonMat : cartonMat);
      parcel.position.set(x, y, z);
      parcel.castShadow = true;
      mailGroup.add(parcel);
      parcelMeshes.push(parcel);
    });

    scene.add(mailGroup);

    // ---------------------------------------------------------------------
    // 4. Waiting Lounge & Visitor Occupancy Figures
    // ---------------------------------------------------------------------
    const loungeBenchMat = track(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.05 })
    );
    const benchSeat = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.42, 1.0)), loungeBenchMat);
    benchSeat.position.set(0, 0.24, 4.4);
    benchSeat.castShadow = true;
    benchSeat.receiveShadow = true;
    scene.add(benchSeat);

    const visitorFigures: THREE.Group[] = [];
    const torsoGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 14));
    const headGeo = track(new THREE.SphereGeometry(0.16, 16, 12));
    const visitorCoatMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55, metalness: 0.08 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe2b89b, roughness: 0.65, metalness: 0.02 })
    );

    const figureSlots: [number, number, number][] = [
      [-0.8, 0, 1.5],
      [0.65, 0, 1.65],
      [-1.1, 0, 3.65],
      [0.95, 0, 3.65],
      [-4.1, 0, -4.4],
      [-4.1, 0, -0.6],
    ];

    figureSlots.forEach(([x, y, z]) => {
      const fig = new THREE.Group();
      fig.position.set(x, y, z);

      const figShadow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.8, 0.8)), contactMat);
      figShadow.rotation.x = -Math.PI / 2;
      figShadow.position.y = 0.012;
      fig.add(figShadow);

      const torso = new THREE.Mesh(torsoGeo, visitorCoatMat);
      torso.position.y = 0.45;
      torso.castShadow = true;
      fig.add(torso);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.04;
      head.castShadow = true;
      fig.add(head);

      scene.add(fig);
      visitorFigures.push(fig);
    });

    // ---------------------------------------------------------------------
    // Sync dynamic React props -> 3D Scene
    // ---------------------------------------------------------------------
    const updateDynamicData = () => {
      const { rooms: liveRooms, visitors: liveVisitors, deliveries: liveDeliveries, theme: liveTheme } =
        stateRef.current;

      // Update Room pod status indicators
      roomStatusLights.forEach(({ mat, roomIndex }) => {
        const room = liveRooms[roomIndex];
        const hex = room ? getRoomStatusHex(room.status) : 0x64748b;
        mat.color.setHex(hex);
        mat.emissive.setHex(hex);
      });

      // Update Parcel visibility from pending deliveries
      const pendingCount = liveDeliveries.filter((d) => d.status !== 'Collected').length;
      const visibleParcels = Math.min(parcelMeshes.length, Math.max(1, pendingCount));
      parcelMeshes.forEach((mesh, idx) => {
        mesh.visible = idx < visibleParcels;
      });

      // Update Visitor figure visibility from checked-in + expected count
      const activeVisitorsCount = liveVisitors.filter((v) => v.status !== 'Checked Out').length;
      const visibleFigures = Math.min(visitorFigures.length, Math.max(1, activeVisitorsCount));
      visitorFigures.forEach((fig, idx) => {
        fig.visible = idx < visibleFigures;
      });

      // Update backdrop & floor texture if theme changed
      const isDarkNow = liveTheme === 'dark';
      const targetBg = isDarkNow ? 0x0b1120 : 0xe2e8f0;
      if ((scene.background as THREE.Color).getHex() !== targetBg) {
        (scene.background as THREE.Color).setHex(targetBg);
        (scene.fog as THREE.Fog).color.setHex(targetBg);
        floorTex = track(createFloorTileTexture(isDarkNow, maxAniso));
        floorMat.map = floorTex;
        floorMat.needsUpdate = true;
      }
    };

    updateDynamicData();

    // ---------------------------------------------------------------------
    // Animation / Render Scheduling (with Software-GL pacing)
    // ---------------------------------------------------------------------
    let rafId = 0;
    let lastTime = performance.now();
    let needsRender = true;
    let contextLost = false;

    const requestRender = () => {
      needsRender = true;
    };

    sceneRefs.current = { requestRender, updateDynamicData };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitionGoalRef.current.active = false;
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
    const onContextRestored = () => {
      contextLost = false;
      requestRender();
      scheduleTick();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scheduleTick = () => {
      if (contextLost) return;
      rafId = requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      if (contextLost) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let animated = false;

      // Smooth damped camera preset glide
      if (transitionGoalRef.current.active) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          transitionGoalRef.current.pos.x,
          5.5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          transitionGoalRef.current.pos.y,
          5.5,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          transitionGoalRef.current.pos.z,
          5.5,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          transitionGoalRef.current.target.x,
          6.0,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          transitionGoalRef.current.target.y,
          6.0,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          transitionGoalRef.current.target.z,
          6.0,
          dt
        );

        if (
          camera.position.distanceTo(transitionGoalRef.current.pos) < 0.04 &&
          controls.target.distanceTo(transitionGoalRef.current.target) < 0.04
        ) {
          transitionGoalRef.current.active = false;
        }
        animated = true;
      }

      // Subtle continuous idle orbit on real GPU when enabled
      if (autoOrbitRef.current && !transitionGoalRef.current.active && !isSoftwareGl) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.55;
        animated = true;
      } else {
        controls.autoRotate = false;
      }

      const controlsUpdated = controls.update();
      if (animated || controlsUpdated || needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }

      if (isSoftwareGl) {
        // Software-GL pacing: only continue rAF while damped camera transition is active
        if (transitionGoalRef.current.active) {
          scheduleTick();
        } else {
          rafId = 0;
        }
      } else {
        scheduleTick();
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
    } else {
      scheduleTick();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Propagate React data/theme changes to active Three.js scene without re-creating WebGL
  useEffect(() => {
    sceneRefs.current?.updateDynamicData();
    sceneRefs.current?.requestRender();
  }, [rooms, visitors, deliveries, theme]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    presetRef.current = preset.id;
    transitionGoalRef.current.pos.set(...preset.position);
    transitionGoalRef.current.target.set(...preset.target);
    transitionGoalRef.current.active = true;
    sceneRefs.current?.requestRender();
  };

  return (
    <div className="relative w-full h-[calc(100vh-8.5rem)] min-h-[540px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-950">
      {/* WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Interactive 3D bg Front Desk lobby spatial view"
      />

      {/* Minimal Top-Left Scene Context Label (Solid surface, no backdrop-filter) */}
      <div className="absolute top-4 left-4 z-10 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2 shadow-sm flex items-center gap-4 text-xs">
        <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
          3D Lobby Twin
        </span>
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
          |
        </span>
        <button
          type="button"
          onClick={() => onNavigateZone('visitors')}
          className="text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 tabular-nums"
        >
          <span className="font-semibold text-slate-900 dark:text-slate-100">{onSiteCount}</span>{' '}
          on site · {expectedCount} expected
        </button>
        <button
          type="button"
          onClick={() => onNavigateZone('deliveries')}
          className="hidden sm:inline text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 tabular-nums"
        >
          <span className="font-semibold text-slate-900 dark:text-slate-100">{heldMailCount}</span>{' '}
          mail held
        </button>
      </div>

      {/* Collapsible Compact Bottom Control Dock (No backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(94%,700px)] bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-xl shadow-md">
        <div className="px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <Camera className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <span>Camera &amp; Zone Controls</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoOrbit((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              {autoOrbit ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  Pause Orbit
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  Auto Orbit
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectPreset(CAMERA_PRESETS[0])}
              aria-label="Reset camera view"
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed((prev) => !prev)}
              aria-label={dockCollapsed ? 'Expand controls' : 'Collapse controls'}
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {dockCollapsed ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {!dockCollapsed && (
          <div className="px-4 pb-3 pt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {CAMERA_PRESETS.map((preset) => {
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigateZone('rooms')}
              className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Manage Rooms →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
