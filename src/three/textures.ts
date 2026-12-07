import * as THREE from 'three';

export interface ProceduralTextureCache {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  roadTextures: THREE.CanvasTexture[]; // indexed 0..15 by 4-bit roadMask
  elevHighwayMap: THREE.CanvasTexture;
  asphaltRoughMap: THREE.CanvasTexture;
  windowGridMap: THREE.CanvasTexture;
  glassFacadeMap: THREE.CanvasTexture;
  brickFacadeMap: THREE.CanvasTexture;
  concreteFacadeMap: THREE.CanvasTexture;
  roofGravelMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  powerWarnMap: THREE.CanvasTexture;
  waterWarnMap: THREE.CanvasTexture;
  wasteWarnMap: THREE.CanvasTexture;
  angryWarnMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureCache {
  const created: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(tex: T, isColor: boolean): T => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    created.push(tex);
    return tex;
  };

  // 1. High-detail aerial meadow & woodland floor texture (512x512)
  const randGrass = seededRand(4219);
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#365629';
  gCtx.fillRect(0, 0, 512, 512);

  // Seamless wrapping organic turf & moss blobs
  for (let i = 0; i < 160; i++) {
    const x = randGrass() * 512;
    const y = randGrass() * 512;
    const r = 16 + randGrass() * 44;
    const tone = randGrass();
    const fill =
      tone < 0.35
        ? 'rgba(72, 108, 48, 0.24)'
        : tone < 0.7
          ? 'rgba(38, 63, 28, 0.28)'
          : 'rgba(98, 122, 58, 0.16)';
    gCtx.fillStyle = fill;
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        if (x + ox + r < 0 || x + ox - r > 512 || y + oy + r < 0 || y + oy - r > 512) continue;
        gCtx.beginPath();
        gCtx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
  }
  // Fine grass blades & earth micro-speckles
  for (let i = 0; i < 6500; i++) {
    const x = randGrass() * 512;
    const y = randGrass() * 512;
    const w = 1 + randGrass() * 2.2;
    const h = 2 + randGrass() * 3.5;
    const t = randGrass();
    gCtx.fillStyle =
      t < 0.45
        ? 'rgba(116, 152, 72, 0.18)'
        : t < 0.85
          ? 'rgba(30, 50, 22, 0.2)'
          : 'rgba(122, 108, 72, 0.14)';
    gCtx.fillRect(x, y, w, h);
  }

  const grassMap = track(new THREE.CanvasTexture(grassCanvas), true);
  grassMap.wrapS = THREE.RepeatWrapping;
  grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(14, 14);

  // Grass bump map (256x256)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  const randBump = seededRand(881);
  for (let i = 0; i < 4000; i++) {
    const v = 86 + Math.floor(randBump() * 88);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(randBump() * 256, randBump() * 256, 2, 2);
  }
  const grassBump = track(new THREE.CanvasTexture(bumpCanvas), false);
  grassBump.wrapS = THREE.RepeatWrapping;
  grassBump.wrapT = THREE.RepeatWrapping;
  grassBump.repeat.set(18, 18);

  // Asphalt roughness / aggregate texture (shared)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, 256, 256);
  const randRough = seededRand(1337);
  for (let i = 0; i < 4500; i++) {
    const v = 165 + Math.floor(randRough() * 80);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(randRough() * 256, randRough() * 256, 2, 2);
  }
  const asphaltRoughMap = track(new THREE.CanvasTexture(roughCanvas), false);
  asphaltRoughMap.wrapS = THREE.RepeatWrapping;
  asphaltRoughMap.wrapT = THREE.RepeatWrapping;

  // 2. High-detail 512x512 Road textures for all 16 bitmasks (1=N, 2=E, 4=S, 8=W)
  // Pre-bake shared concrete sidewalk & aggregate asphalt sheets once for instant startup
  const sidewalkBaseCanvas = document.createElement('canvas');
  sidewalkBaseCanvas.width = 512;
  sidewalkBaseCanvas.height = 512;
  const swCtx = sidewalkBaseCanvas.getContext('2d')!;
  const randSw = seededRand(901);
  swCtx.fillStyle = '#9aa3ae';
  swCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    swCtx.fillStyle = randSw() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
    swCtx.fillRect(randSw() * 512, randSw() * 512, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(51, 65, 85, 0.24)';
  swCtx.lineWidth = 2;
  for (let g = 64; g < 512; g += 64) {
    swCtx.beginPath();
    swCtx.moveTo(g, 0);
    swCtx.lineTo(g, 512);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, g);
    swCtx.lineTo(512, g);
    swCtx.stroke();
  }

  const asphaltBaseCanvas = document.createElement('canvas');
  asphaltBaseCanvas.width = 512;
  asphaltBaseCanvas.height = 512;
  const asCtx = asphaltBaseCanvas.getContext('2d')!;
  const randAs = seededRand(977);
  asCtx.fillStyle = '#242a33';
  asCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    asCtx.fillStyle = randAs() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(8,12,18,0.16)';
    asCtx.fillRect(randAs() * 512, randAs() * 512, 2, 2);
  }

  const roadTextures: THREE.CanvasTexture[] = [];
  for (let mask = 0; mask < 16; mask++) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Stamp pre-baked concrete sidewalk base
    ctx.drawImage(sidewalkBaseCanvas, 0, 0);

    const hasN = (mask & 1) !== 0;
    const hasE = (mask & 2) !== 0;
    const hasS = (mask & 4) !== 0;
    const hasW = (mask & 8) !== 0;
    const connCount = (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0);

    // Asphalt roadbed (92..420)
    const rMin = 92;
    const rMax = 420;
    const rWidth = rMax - rMin;

    // Stamp pre-baked aggregate asphalt + weathered dark tire tracks inside clipped road surface
    ctx.save();
    ctx.beginPath();
    ctx.rect(rMin, rMin, rWidth, rWidth);
    if (hasN) ctx.rect(rMin, 0, rWidth, rMin + 6);
    if (hasS) ctx.rect(rMin, rMax - 6, rWidth, 512 - rMax + 6);
    if (hasW) ctx.rect(0, rMin, rMin + 6, rWidth);
    if (hasE) ctx.rect(rMax - 6, rMin, 512 - rMax + 6, rWidth);
    ctx.clip();

    ctx.drawImage(asphaltBaseCanvas, 0, 0);

    // Tire wear polish bands along driving lanes
    ctx.fillStyle = 'rgba(10, 14, 20, 0.22)';
    if (hasN) {
      ctx.fillRect(160, 0, 32, rMax);
      ctx.fillRect(320, 0, 32, rMax);
    }
    if (hasS) {
      ctx.fillRect(160, rMin, 32, 512 - rMin);
      ctx.fillRect(320, rMin, 32, 512 - rMin);
    }
    if (hasW) {
      ctx.fillRect(0, 160, rMax, 32);
      ctx.fillRect(0, 320, rMax, 32);
    }
    if (hasE) {
      ctx.fillRect(rMin, 160, 512 - rMin, 32);
      ctx.fillRect(rMin, 320, 512 - rMin, 32);
    }
    ctx.restore();

    // Raised curb edges + ambient curb gutter shadow + storm drain grates
    const drawCurbSegment = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(x1 + nx * 4, y1 + ny * 4);
      ctx.lineTo(x2 + nx * 4, y2 + ny * 4);
      ctx.stroke();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1 - nx * 2, y1 - ny * 2);
      ctx.lineTo(x2 - nx * 2, y2 - ny * 2);
      ctx.stroke();
    };
    if (!hasN) drawCurbSegment(rMin, rMin, rMax, rMin, 0, 1);
    if (!hasS) drawCurbSegment(rMin, rMax, rMax, rMax, 0, -1);
    if (!hasW) drawCurbSegment(rMin, rMin, rMin, rMax, 1, 0);
    if (!hasE) drawCurbSegment(rMax, rMin, rMax, rMax, -1, 0);

    // Corner curbs for connecting arms
    if (hasN) {
      drawCurbSegment(rMin, 0, rMin, rMin, 1, 0);
      drawCurbSegment(rMax, 0, rMax, rMin, -1, 0);
    }
    if (hasS) {
      drawCurbSegment(rMin, rMax, rMin, 512, 1, 0);
      drawCurbSegment(rMax, rMax, rMax, 512, -1, 0);
    }
    if (hasW) {
      drawCurbSegment(0, rMin, rMin, rMin, 0, 1);
      drawCurbSegment(0, rMax, rMin, rMax, 0, -1);
    }
    if (hasE) {
      drawCurbSegment(rMax, rMin, 512, rMin, 0, 1);
      drawCurbSegment(rMax, rMax, 512, rMax, 0, -1);
    }

    // Subtle storm drain grates near gutter edges on straight roads
    if (connCount === 2 && ((hasN && hasS) || (hasE && hasW))) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      if (hasN && hasS) {
        ctx.fillRect(rMin + 18, 0, 3, 512);
        ctx.fillRect(rMax - 21, 0, 3, 512);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(rMin + 4, 240, 12, 28);
        ctx.fillRect(rMax - 16, 240, 12, 28);
      } else {
        ctx.fillRect(0, rMin + 18, 512, 3);
        ctx.fillRect(0, rMax - 21, 512, 3);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(240, rMin + 4, 28, 12);
        ctx.fillRect(240, rMax - 16, 28, 12);
      }
    }

    // Yellow double-centerline or intersection crosswalks + stop bars
    const isIntersection = connCount >= 3;
    if (!isIntersection) {
      ctx.fillStyle = '#eab308';
      if (hasN) {
        ctx.fillRect(247, 0, 6, 256);
        ctx.fillRect(259, 0, 6, 256);
      }
      if (hasS) {
        ctx.fillRect(247, 256, 6, 256);
        ctx.fillRect(259, 256, 6, 256);
      }
      if (hasW) {
        ctx.fillRect(0, 247, 256, 6);
        ctx.fillRect(0, 259, 256, 6);
      }
      if (hasE) {
        ctx.fillRect(256, 247, 256, 6);
        ctx.fillRect(256, 259, 256, 6);
      }
    } else {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
      const drawZebraH = (yPos: number, stopY: number) => {
        for (let x = rMin + 28; x < rMax - 24; x += 42) {
          ctx.fillRect(x, yPos, 22, 46);
        }
        ctx.fillRect(rMin + 24, stopY, (rMax - rMin) / 2 - 28, 7);
      };
      const drawZebraV = (xPos: number, stopX: number) => {
        for (let y = rMin + 28; y < rMax - 24; y += 42) {
          ctx.fillRect(xPos, y, 46, 22);
        }
        ctx.fillRect(stopX, rMin + 24, 7, (rMax - rMin) / 2 - 28);
      };
      if (hasN) drawZebraH(42, 22);
      if (hasS) drawZebraH(424, 482);
      if (hasW) drawZebraV(42, 22);
      if (hasE) drawZebraV(424, 482);
    }

    const tex = track(new THREE.CanvasTexture(c), true);
    roadTextures.push(tex);
  }

  // 3. Detailed Apartment Window Grid Facade (256x256)
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 256;
  winCanvas.height = 256;
  const wCtx = winCanvas.getContext('2d')!;
  wCtx.fillStyle = '#d4c8b2';
  wCtx.fillRect(0, 0, 256, 256);
  const randWin = seededRand(505);
  for (let i = 0; i < 1600; i++) {
    wCtx.fillStyle = randWin() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,48,32,0.06)';
    wCtx.fillRect(randWin() * 256, randWin() * 256, 3, 2);
  }
  // Architectural stone floor bands
  for (let y = 0; y < 256; y += 64) {
    wCtx.fillStyle = 'rgba(72, 58, 42, 0.16)';
    wCtx.fillRect(0, y, 256, 7);
    wCtx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    wCtx.fillRect(0, y + 7, 256, 2);
  }
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 16 + col * 60;
      const wy = 14 + row * 64;
      const lit = (row * 5 + col * 3) % 5 === 0;
      // Outer recessed frame & lintel
      wCtx.fillStyle = '#6d6050';
      wCtx.fillRect(wx - 3, wy - 4, 42, 46);
      // Window glass gradient (sky reflection + interior blinds)
      const grad = wCtx.createLinearGradient(wx, wy, wx, wy + 38);
      if (lit) {
        grad.addColorStop(0, '#fef3c7');
        grad.addColorStop(1, '#f59e0b');
      } else {
        grad.addColorStop(0, '#475f78');
        grad.addColorStop(0.45, '#2b3b4e');
        grad.addColorStop(1, '#18222e');
      }
      wCtx.fillStyle = grad;
      wCtx.fillRect(wx, wy, 36, 38);
      // Center mullion + sill
      wCtx.fillStyle = '#94a3b8';
      wCtx.fillRect(wx + 17, wy, 2, 38);
      wCtx.fillStyle = '#e2d8c8';
      wCtx.fillRect(wx - 4, wy + 39, 44, 4);
    }
  }
  const windowGridMap = track(new THREE.CanvasTexture(winCanvas), true);
  windowGridMap.wrapS = THREE.RepeatWrapping;
  windowGridMap.wrapT = THREE.RepeatWrapping;

  // 4. High-Rise Glass Curtain Wall Facade (256x256)
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 256;
  glassCanvas.height = 256;
  const glCtx = glassCanvas.getContext('2d')!;
  glCtx.fillStyle = '#14263b';
  glCtx.fillRect(0, 0, 256, 256);
  const randGl = seededRand(717);
  for (let row = 0; row < 6; row++) {
    const ry = row * 42 + 4;
    for (let col = 0; col < 4; col++) {
      const rx = col * 64 + 3;
      const skyTint = randGl();
      const grad = glCtx.createLinearGradient(rx, ry, rx, ry + 32);
      grad.addColorStop(0, skyTint > 0.4 ? '#7dd3fc' : '#38bdf8');
      grad.addColorStop(0.55, '#0369a1');
      grad.addColorStop(1, '#0f2942');
      glCtx.fillStyle = grad;
      glCtx.fillRect(rx, ry, 58, 32);
      if (randGl() > 0.72) {
        glCtx.fillStyle = 'rgba(254, 240, 138, 0.25)';
        glCtx.fillRect(rx + 6, ry + 14, 46, 16);
      }
    }
    // Brushed aluminum spandrel band
    glCtx.fillStyle = '#475569';
    glCtx.fillRect(0, row * 42, 256, 4);
    glCtx.fillStyle = '#94a3b8';
    glCtx.fillRect(0, row * 42 + 36, 256, 6);
  }
  for (let col = 0; col < 4; col++) {
    glCtx.fillStyle = '#64748b';
    glCtx.fillRect(col * 64, 0, 3, 256);
  }
  const glassFacadeMap = track(new THREE.CanvasTexture(glassCanvas), true);
  glassFacadeMap.wrapS = THREE.RepeatWrapping;
  glassFacadeMap.wrapT = THREE.RepeatWrapping;

  // 5. Realistic Weathered Brick Masonry Facade (256x256)
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 256;
  brickCanvas.height = 256;
  const brCtx = brickCanvas.getContext('2d')!;
  brCtx.fillStyle = '#9ca3af';
  brCtx.fillRect(0, 0, 256, 256);
  const randBr = seededRand(303);
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 8; col++) {
      const shade = Math.floor((randBr() - 0.5) * 32);
      const r = Math.min(255, Math.max(80, 158 + shade));
      const g = Math.min(255, Math.max(40, 72 + Math.floor(shade * 0.5)));
      const b = Math.min(255, Math.max(30, 52 + Math.floor(shade * 0.4)));
      brCtx.fillStyle = `rgb(${r},${g},${b})`;
      brCtx.fillRect(col * 32 + offset + 1, row * 16 + 1, 30, 14);
    }
  }
  const brickFacadeMap = track(new THREE.CanvasTexture(brickCanvas), true);
  brickFacadeMap.wrapS = THREE.RepeatWrapping;
  brickFacadeMap.wrapT = THREE.RepeatWrapping;

  // 6. Architectural Poured Concrete Panel Texture (256x256)
  const concCanvas = document.createElement('canvas');
  concCanvas.width = 256;
  concCanvas.height = 256;
  const coCtx = concCanvas.getContext('2d')!;
  coCtx.fillStyle = '#b9c2cc';
  coCtx.fillRect(0, 0, 256, 256);
  const randCo = seededRand(612);
  for (let i = 0; i < 2000; i++) {
    coCtx.fillStyle = randCo() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,41,59,0.07)';
    coCtx.fillRect(randCo() * 256, randCo() * 256, 3, 3);
  }
  coCtx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  coCtx.lineWidth = 2;
  for (let p = 64; p < 256; p += 64) {
    coCtx.beginPath();
    coCtx.moveTo(p, 0);
    coCtx.lineTo(p, 256);
    coCtx.stroke();
    coCtx.beginPath();
    coCtx.moveTo(0, p);
    coCtx.lineTo(256, p);
    coCtx.stroke();
  }
  const concreteFacadeMap = track(new THREE.CanvasTexture(concCanvas), true);
  concreteFacadeMap.wrapS = THREE.RepeatWrapping;
  concreteFacadeMap.wrapT = THREE.RepeatWrapping;

  // 7. Rooftop Tar-Gravel Membrane (128x128)
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 128;
  roofCanvas.height = 128;
  const rfCtx = roofCanvas.getContext('2d')!;
  rfCtx.fillStyle = '#4b5563';
  rfCtx.fillRect(0, 0, 128, 128);
  const randRf = seededRand(99);
  for (let i = 0; i < 1200; i++) {
    const v = 58 + Math.floor(randRf() * 44);
    rfCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    rfCtx.fillRect(randRf() * 128, randRf() * 128, 2, 2);
  }
  const roofGravelMap = track(new THREE.CanvasTexture(roofCanvas), true);
  roofGravelMap.wrapS = THREE.RepeatWrapping;
  roofGravelMap.wrapT = THREE.RepeatWrapping;

  // 8. Corrugated industrial metal bump map
  const corrCanvas = document.createElement('canvas');
  corrCanvas.width = 64;
  corrCanvas.height = 64;
  const cCtx = corrCanvas.getContext('2d')!;
  for (let x = 0; x < 64; x += 4) {
    cCtx.fillStyle = x % 8 === 0 ? '#cccccc' : '#666666';
    cCtx.fillRect(x, 0, 4, 64);
  }
  const corrugatedBump = track(new THREE.CanvasTexture(corrCanvas), false);
  corrugatedBump.wrapS = THREE.RepeatWrapping;
  corrugatedBump.wrapT = THREE.RepeatWrapping;
  corrugatedBump.repeat.set(3, 2);

  // 9. Multi-scale wind-driven water wave bump map (256x256)
  const watCanvas = document.createElement('canvas');
  watCanvas.width = 256;
  watCanvas.height = 256;
  const waCtx = watCanvas.getContext('2d')!;
  waCtx.fillStyle = '#808080';
  waCtx.fillRect(0, 0, 256, 256);
  const randWat = seededRand(777);
  for (let i = 0; i < 160; i++) {
    const wx = randWat() * 256;
    const wy = randWat() * 256;
    const rad = 8 + randWat() * 20;
    waCtx.strokeStyle = i % 2 === 0 ? 'rgba(215,215,215,0.45)' : 'rgba(65,65,65,0.45)';
    waCtx.lineWidth = 1.8;
    waCtx.beginPath();
    waCtx.ellipse(wx, wy, rad * 1.4, rad * 0.6, 0.25, 0, Math.PI * 2);
    waCtx.stroke();
  }
  const waterBump = track(new THREE.CanvasTexture(watCanvas), false);
  waterBump.wrapS = THREE.RepeatWrapping;
  waterBump.wrapT = THREE.RepeatWrapping;
  waterBump.repeat.set(22, 22);

  // 10. Warning icon sprites (⚡ and 💧)
  const makeWarningSprite = (symbol: string, bg: string, border: string): THREE.CanvasTexture => {
    const sc = document.createElement('canvas');
    sc.width = 128;
    sc.height = 128;
    const sCtx = sc.getContext('2d')!;
    sCtx.clearRect(0, 0, 128, 128);

    sCtx.beginPath();
    sCtx.arc(64, 64, 48, 0, Math.PI * 2);
    sCtx.fillStyle = bg;
    sCtx.fill();
    sCtx.lineWidth = 8;
    sCtx.strokeStyle = border;
    sCtx.stroke();

    sCtx.font = 'bold 54px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillStyle = '#ffffff';
    sCtx.fillText(symbol, 64, 66);

    return track(new THREE.CanvasTexture(sc), true);
  };

  const powerWarnMap = makeWarningSprite('⚡', '#dc2626', '#fef08a');
  const waterWarnMap = makeWarningSprite('💧', '#0284c7', '#bae6fd');
  const wasteWarnMap = makeWarningSprite('🗑️', '#d97706', '#fde68a');
  const angryWarnMap = makeWarningSprite('😡', '#be123c', '#fecdd3');

  // 11. Seamless Elevated Expressway / Ramp Deck Texture (U = across width, V = along direction)
  const elevCanvas = document.createElement('canvas');
  elevCanvas.width = 256;
  elevCanvas.height = 256;
  const eCtx = elevCanvas.getContext('2d')!;
  eCtx.drawImage(asphaltBaseCanvas, 0, 0, 512, 512, 0, 0, 256, 256);
  // Concrete deck edge curbs
  eCtx.fillStyle = '#64748b';
  eCtx.fillRect(0, 0, 14, 256);
  eCtx.fillRect(242, 0, 14, 256);
  // Crisp white edge shoulder lines
  eCtx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  eCtx.fillRect(18, 0, 4, 256);
  eCtx.fillRect(234, 0, 4, 256);
  // Subtle tire tracks in left/right lanes
  eCtx.fillStyle = 'rgba(8, 12, 18, 0.24)';
  eCtx.fillRect(54, 0, 32, 256);
  eCtx.fillRect(170, 0, 32, 256);
  // Double-yellow highway center divider
  eCtx.fillStyle = '#eab308';
  eCtx.fillRect(122, 0, 4, 256);
  eCtx.fillRect(130, 0, 4, 256);
  // Subtle expansion joint seam
  eCtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  eCtx.fillRect(14, 253, 228, 3);
  const elevHighwayMap = track(new THREE.CanvasTexture(elevCanvas), true);
  elevHighwayMap.wrapS = THREE.ClampToEdgeWrapping;
  elevHighwayMap.wrapT = THREE.RepeatWrapping;

  return {
    grassMap,
    grassBump,
    roadTextures,
    elevHighwayMap,
    asphaltRoughMap,
    windowGridMap,
    glassFacadeMap,
    brickFacadeMap,
    concreteFacadeMap,
    roofGravelMap,
    corrugatedBump,
    waterBump,
    powerWarnMap,
    waterWarnMap,
    wasteWarnMap,
    angryWarnMap,
    dispose: () => {
      for (const tex of created) tex.dispose();
    },
  };
}
