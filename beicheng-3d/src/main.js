import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const stage = document.querySelector('#stage')
const loading = document.querySelector('#loading')

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
stage.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1, 2200)
camera.position.set(430, 370, 570)

const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0, 8, -10)
controls.enableDamping = true
controls.dampingFactor = 0.07
controls.enablePan = true
controls.screenSpacePanning = false
controls.minDistance = 20
controls.maxDistance = 1150
controls.maxPolarAngle = Math.PI * 0.49
controls.minPolarAngle = 0.10
controls.rotateSpeed = 0.65
controls.zoomSpeed = 0.9
controls.update()

const hemi = new THREE.HemisphereLight(0xdcecfa, 0x586457, 1.45)
scene.add(hemi)
const sun = new THREE.DirectionalLight(0xfff0d2, 2.35)
sun.position.set(-340, 480, 300)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.left = -520
sun.shadow.camera.right = 520
sun.shadow.camera.top = 520
sun.shadow.camera.bottom = -520
sun.shadow.camera.near = 50
sun.shadow.camera.far = 1400
sun.shadow.bias = -0.00045
sun.shadow.normalBias = 0.5
scene.add(sun)
const fill = new THREE.DirectionalLight(0xc3d9f0, 0.42)
fill.position.set(320, 180, -340)
scene.add(fill)

let seed = 20261226
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
function rr(a, b) { return a + rand() * (b - a) }

function canvasTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  return tex
}

function grassTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#68845b'; ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = rand() > .5 ? `rgba(205,220,160,${rr(.02,.06)})` : `rgba(28,48,28,${rr(.02,.08)})`
      ctx.fillRect(rand() * w, rand() * h, rr(1, 4), rr(1, 4))
    }
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = `rgba(20,40,22,${rr(.02,.05)})`
      ctx.fillRect(0, y, w, rr(8, 25))
    }
  }, 7, 6)
}

function paverTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b9b7ac'; ctx.fillRect(0, 0, w, h)
    const s = 64
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      ctx.fillStyle = `rgb(${rr(165,190)},${rr(160,180)},${rr(146,165)})`
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2)
    }
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = rand() > .5 ? 'rgba(255,255,255,.03)' : 'rgba(30,30,30,.03)'
      ctx.fillRect(rand() * w, rand() * h, rr(1, 3), rr(1, 3))
    }
  }, 7, 6)
}

function roadTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#51575a'; ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = rand() > .5 ? `rgba(255,255,255,${rr(.015,.05)})` : `rgba(0,0,0,${rr(.02,.07)})`
      ctx.fillRect(rand() * w, rand() * h, rr(1, 3), rr(1, 3))
    }
  }, 12, 5)
}

const grass = grassTexture()
const paver = paverTexture()
const roadTex = roadTexture()
const grassMat = new THREE.MeshStandardMaterial({ map: grass, color: 0xc6d1b7, roughness: 1 })
const paverMat = new THREE.MeshStandardMaterial({ map: paver, color: 0xe5ddce, roughness: 1 })
const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, color: 0x777b7c, roughness: 1 })
const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a6264, roughness: 0.86, metalness: 0.05 })
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e7df, roughness: 0.78 })
const glassMat = new THREE.MeshStandardMaterial({ color: 0x5f89a2, roughness: 0.3, metalness: 0.22, transparent: true, opacity: 0.78 })
const darkMat = new THREE.MeshStandardMaterial({ color: 0x314650, roughness: 0.5, metalness: 0.15 })
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x65503d, roughness: 1 })

// ---------------- 边界与底图 ----------------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1500), grassMat)
ground.rotation.x = -Math.PI / 2
ground.position.y = -0.10
ground.receiveShadow = true
scene.add(ground)

// 校区主要铺装场地
function pavedRect(x, z, w, d, y = 0.04, mat = paverMat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  scene.add(m)
  return m
}
// 中央图书馆前广场与中轴步道
pavedRect(-65, 0, 230, 195, 0.045)
pavedRect(-65, 160, 140, 115, 0.05)
pavedRect(-65, 250, 55, 180, 0.05)
pavedRect(-255, -65, 215, 90, 0.045)
pavedRect(-260, 55, 170, 85, 0.045)
pavedRect(-290, 170, 160, 125, 0.045)
pavedRect(55, -45, 115, 335, 0.045)
pavedRect(55, 215, 100, 110, 0.045)

// 道路
function road(x, z, w, d, y = 0.065) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  scene.add(m)
}
road(0, -390, 1300, 26)
road(0, 392, 1300, 23)
road(-405, 0, 24, 900)
road(408, 0, 20, 900)
road(0, -152, 790, 18)
road(0, -332, 760, 12)
// 校园内部环路
road(-342, 0, 14, 660)
road(348, 0, 12, 680)
road(0, 327, 700, 12)
// 路缘线
const lineMat = new THREE.MeshBasicMaterial({ color: 0xf0eee2, transparent: true, opacity: 0.55 })
function lane(x, z, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.078, z)
  scene.add(m)
}
for (const z of [-402, -378, 380, 404]) lane(0, z, 1300, .5)
for (const x of [-416, -394, 397, 419]) lane(x, 0, .5, 900)
lane(0, -143, 780, .45)
lane(0, -161, 780, .45)
lane(0, 321, 700, .45)

// ---------------- 体育场与运动场 ----------------
const trackTex = canvasTexture(1024, 656, (ctx, w, h) => {
  ctx.fillStyle = '#779a61'; ctx.fillRect(0, 0, w, h)
  // 足球场草坪条纹
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(210,230,170,.10)' : 'rgba(20,60,30,.10)'
    ctx.fillRect(0, i * h / 16, w, h / 16)
  }
  // 红色跑道
  ctx.fillStyle = '#b55d4a'
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 470, 288, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#779a61'
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 376, 205, 0, 0, Math.PI * 2); ctx.fill()
  // 跑道分道线
  ctx.strokeStyle = 'rgba(255,235,220,.70)'; ctx.lineWidth = 2
  for (let i = 0; i < 8; i++) {
    const r = 1 - i * .035
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 466 * r, 284 * r, 0, 0, Math.PI * 2); ctx.stroke()
  }
  // 足球场线
  ctx.strokeStyle = 'rgba(245,250,230,.65)'; ctx.lineWidth = 3
  ctx.strokeRect(w / 2 - 150, h / 2 - 96, 300, 192)
  ctx.beginPath(); ctx.moveTo(w / 2, h / 2 - 96); ctx.lineTo(w / 2, h / 2 + 96); ctx.stroke()
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2); ctx.stroke()
}, 1, 1)
const trackMat = new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.95 })
const track = new THREE.Mesh(new THREE.PlaneGeometry(215, 138), trackMat)
track.rotation.x = -Math.PI / 2
track.position.set(-255, 0.055, -247)
track.receiveShadow = true
scene.add(track)

// ---------------- 建筑立面纹理 ----------------
function facadeTexture(b) {
  const floors = Math.max(1, b.floors || Math.round(b.h / 4))
  const cols = Math.max(2, Math.round(b.w / 6))
  const style = b.style || 'grid'
  const palette = {
    grid: ['#e6e5dd', '#4e7087', '#a6a7a2'],
    tower: ['#f2f2eb', '#3f627a', '#c9cac4'],
    teaching: ['#e9e7e0', '#57788d', '#b34f3e'],
    dorm: ['#ddd2be', '#4f6570', '#b8aa91'],
    library: ['#e9e6dc', '#3f6f8c', '#8b8f8d'],
    glass: ['#dfe5e5', '#37637f', '#a9afab'],
    admin: ['#e8e2d7', '#4e6f82', '#b14d3d'],
    sport: ['#dfe4e3', '#3e6984', '#b6bcb9'],
    art: ['#eae5da', '#476d85', '#b45a46'],
    low: ['#e5ded2', '#557381', '#b7ad9c']
  }[style] || ['#e6e5dd', '#4e7087', '#a6a7a2']
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = palette[0]; ctx.fillRect(0, 0, w, h)
    const fh = h / floors
    const cw = w / cols
    for (let f = 0; f < floors; f++) {
      const y = h - (f + 1) * fh
      if (style === 'dorm') {
        ctx.fillStyle = 'rgba(255,252,240,.22)'
        ctx.fillRect(0, y + fh * .70, w, fh * .18)
      }
      for (let c = 0; c < cols; c++) {
        const x = c * cw
        const inset = style === 'glass' ? .12 : .22
        ctx.fillStyle = palette[1]
        ctx.fillRect(x + cw * inset, y + fh * 0.18, cw * (1 - inset * 2), fh * 0.63)
        ctx.fillStyle = palette[0]
        ctx.fillRect(x + cw * (inset + .12), y + fh * .24, cw * .13, fh * .5)
        ctx.fillStyle = style === 'teaching' ? palette[2] : 'rgba(255,255,255,.12)'
        if (style === 'teaching') ctx.fillRect(x + cw * .08, y + fh * .80, cw * .84, fh * .12)
        if (style === 'admin') ctx.fillRect(0, y + fh * .82, w, fh * .12)
      }
      ctx.fillStyle = 'rgba(255,255,255,.08)'
      ctx.fillRect(0, y, w, fh * .05)
    }
    // subtle noise and vertical color break
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = rand() > .5 ? `rgba(255,255,255,${rr(.015,.05)})` : `rgba(0,0,0,${rr(.015,.05)})`
      ctx.fillRect(rand() * w, rand() * h, rr(1, 4), rr(1, 3))
    }
  }, 1, 1)
}

function boxMesh(b, x, z, w, d, h, material) {
  const geo = new THREE.BoxGeometry(w, h, d)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.set(x, h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

function buildBlock(b) {
  const tex = facadeTexture(b)
  const side = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.03 })
  const roof = roofMat
  const mats = [side, side, roof, roof, side, side]
  let y0 = 0
  if (b.style === 'tower' || b.style === 'library' || b.style === 'glass') {
    // glass podium for the taller new buildings
    const podiumH = b.style === 'library' ? 0 : 7
    if (podiumH) {
      const ptex = facadeTexture({ w: b.w + 12, floors: 2, style: 'glass' })
      const pm = new THREE.MeshStandardMaterial({ map: ptex, roughness: .5, metalness: .1 })
      boxMesh(b, b.x, b.z, b.w + 12, b.d + 12, podiumH, [pm, pm, roof, roof, pm, pm])
      y0 = podiumH
    }
  }
  const geo = new THREE.BoxGeometry(b.w, b.h - y0, b.d)
  const mesh = new THREE.Mesh(geo, mats)
  mesh.position.set(b.x, y0 + (b.h - y0) / 2, b.z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  // 女儿墙
  const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.3, 1.2, b.d + 1.3), roofMat)
  cap.position.set(b.x, b.h + 0.55, b.z)
  cap.castShadow = true
  scene.add(cap)
  // 高层屋顶设备
  if (b.h > 35) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(b.w * .32, 2.2, b.d * .32), darkMat)
    ac.position.set(b.x, b.h + 2.1, b.z)
    ac.castShadow = true
    scene.add(ac)
  }
}

function buildLibrary(b) {
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, floors: 8, style: 'library' }), roughness: 0.62, metalness: 0.06 })
  const wing = 27
  const h = b.h
  const cw = b.w - wing * 2
  const cd = b.d - wing * 2
  for (const s of [-1, 1]) {
    // north/south wings
    boxMesh(b, b.x, b.z + s * (b.d / 2 - wing / 2), b.w, wing, h, [side, side, roofMat, roofMat, side, side])
    // west/east wings
    boxMesh(b, b.x + s * (b.w / 2 - wing / 2), b.z, wing, cd, h, [side, side, roofMat, roofMat, side, side])
  }
  // 中庭玻璃顶
  const glass = new THREE.Mesh(new THREE.ConeGeometry(Math.min(cw, cd) * .46, 13, 4), glassMat)
  glass.rotation.y = Math.PI / 4
  glass.position.set(b.x, h + 6.2, b.z)
  glass.castShadow = true
  scene.add(glass)
  const base = new THREE.Mesh(new THREE.BoxGeometry(cw * .86, 2.2, cd * .86), darkMat)
  base.position.set(b.x, h + 1.1, b.z)
  scene.add(base)
}

function buildArt(b) {
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, floors: 4, style: 'art' }), roughness: 0.72 })
  const main = [side, side, roofMat, roofMat, side, side]
  boxMesh(b, b.x - b.w * .22, b.z, b.w * .55, b.d, b.h, main)
  boxMesh(b, b.x + b.w * .20, b.z - b.d * .35, b.w * .48, b.d * .3, b.h, main)
  boxMesh(b, b.x + b.w * .20, b.z + b.d * .35, b.w * .48, b.d * .3, b.h, main)
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(b.w * .26, b.w * .26, b.h * .72, 24), glassMat)
  glass.position.set(b.x + b.w * .18, b.h * .36, b.z)
  glass.castShadow = true
  scene.add(glass)
}

function gateSignTexture() {
  return canvasTexture(1024, 160, (ctx, w, h) => {
    ctx.fillStyle = '#f2f0e9'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#b08b54'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16)
    ctx.fillStyle = '#273b45'; ctx.font = '700 104px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北京城市学院', w / 2, h / 2 + 3)
  }, 1, 1)
}
const signMat = new THREE.MeshStandardMaterial({ map: gateSignTexture(), roughness: .7 })

function buildGate(b) {
  const g = new THREE.Group()
  const pillarMat = whiteMat
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(4.6, 12, 4.6), pillarMat)
    p.position.set(s * 14, 6, 0); p.castShadow = true; g.add(p)
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(38, 4.5, 6.5), pillarMat)
  beam.position.set(0, 13.6, 0); beam.castShadow = true; g.add(beam)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(27, 4.1), signMat)
  sign.position.set(0, 13.55, 3.35); g.add(sign)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(41, 1.1, 9), roofMat)
  roof.position.set(0, 16.3, 0); roof.castShadow = true; g.add(roof)
  g.position.set(b.x, 0, b.z)
  g.rotation.y = b.ry || 0
  scene.add(g)
}

// ---------------- 建筑数据 ----------------
const buildings = [
  { name: '12#体育中心', x: -315, z: -315, w: 58, d: 58, h: 24, floors: 4, style: 'sport', key: true, kind: 'box', desc: '4层 · 24m · 体育中心（三期规划）' },
  { name: '体育场', x: -255, z: -247, w: 215, d: 138, h: 1, floors: 0, key: true, kind: 'track', desc: '标准田径场 / 足球场' },
  { name: '13#培训中心', x: -65, z: -302, w: 98, d: 42, h: 39.75, floors: 9, style: 'grid', key: true, desc: '9层 · 39.75m · 培训中心（三期规划）' },
  { name: '1#实训楼', x: -65, z: -218, w: 100, d: 42, h: 49.5, floors: 9, style: 'grid', key: true, desc: '9层 · 49.5m · 实训楼（三期规划）' },
  { name: '16#学研中心', x: 20, z: -304, w: 38, d: 36, h: 59.4, floors: 13, style: 'tower', key: true, desc: '13层 · 59.4m · 学研中心（三期规划）' },
  { name: '14#学研中心', x: 78, z: -304, w: 38, d: 36, h: 59.4, floors: 13, style: 'tower', key: true, desc: '13层 · 59.4m · 学研中心（三期规划）' },
  { name: '15#硕博楼', x: 49, z: -215, w: 108, d: 38, h: 46.15, floors: 11, style: 'tower', key: true, desc: '11层 · 46.15m · 硕博楼（三期规划）' },
  { name: '11#展览中心', x: -252, z: -75, w: 82, d: 50, h: 15, floors: 2, style: 'glass', key: true, desc: '2层 · 15m · 展览中心（三期规划）' },
  { name: '6#图书馆', x: -65, z: 0, w: 116, d: 104, h: 45, floors: 8, style: 'library', key: true, kind: 'library', desc: '8层 · 45m · 中央图书馆（三期规划）' },
  { name: '10#行政办公楼', x: -260, z: 55, w: 86, d: 45, h: 18.75, floors: 3, style: 'admin', key: true, desc: '3层 · 18.75m · 行政办公楼（三期规划）' },
  { name: '9#艺术楼', x: -292, z: 170, w: 78, d: 92, h: 24, floors: 4, style: 'art', key: true, kind: 'art', desc: '4层 · 24m · 艺术楼（三期规划）' },
  { name: '8#校友之家', x: -172, z: 283, w: 86, d: 44, h: 6.5, floors: 1, style: 'low', key: false, desc: '1层 · 6.5m · 校友之家（三期规划）' },
  { name: '2#教学楼', x: 48, z: -59, w: 66, d: 36, h: 24, floors: 5, style: 'teaching', key: true, desc: '5层 · 24m · 教学楼（三期规划）' },
  { name: '3#教学楼', x: 48, z: 43, w: 66, d: 36, h: 24, floors: 5, style: 'teaching', key: false, desc: '5层 · 24m · 教学楼（三期规划）' },
  { name: '4#教学楼', x: 48, z: 145, w: 66, d: 36, h: 24, floors: 5, style: 'teaching', key: false, desc: '5层 · 24m · 教学楼（三期规划）' },
  { name: '5#教学楼', x: 48, z: 247, w: 66, d: 36, h: 24, floors: 5, style: 'teaching', key: true, desc: '5层 · 24m · 教学楼（三期规划）' },
  { name: '1号宿舍楼', x: 160, z: 250, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '2号宿舍楼', x: 160, z: 196, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '3号宿舍楼', x: 160, z: 142, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '4号宿舍楼', x: 274, z: 247, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '5号宿舍楼', x: 274, z: 180, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '6号宿舍楼', x: 274, z: 114, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '7号宿舍楼', x: 206, z: 62, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '8号宿舍楼', x: 206, z: 10, w: 54, d: 36, h: 28, floors: 8, style: 'dorm', key: false, desc: '8层 · 约28m · 生活组团（已建成）' },
  { name: '餐厅', x: 146, z: 78, w: 52, d: 30, h: 12, floors: 2, style: 'low', key: true, desc: '2层 · 12m · 学生餐厅（已建成）' },
  { name: '生活组团', x: 208, z: 130, w: 160, d: 292, h: 28, floors: 8, kind: 'area', key: true, desc: '1—8号宿舍楼与餐厅（已建成生活组团）' },
  { name: '南门', x: -70, z: 338, w: 34, d: 10, h: 18, kind: 'gate', key: true, desc: '南门（崇新街）' },
  { name: '西门', x: -352, z: -18, w: 34, d: 10, h: 18, kind: 'gate', ry: -Math.PI / 2, key: true, desc: '西门（木燕路）' },
  { name: '北门', x: 38, z: -338, w: 34, d: 10, h: 18, kind: 'gate', ry: Math.PI, key: true, desc: '北门（白马路）' }
]

// 建筑生成
for (const b of buildings) {
  const kind = b.kind || 'box'
  if (kind === 'box') buildBlock(b)
  else if (kind === 'library') buildLibrary(b)
  else if (kind === 'art') buildArt(b)
  else if (kind === 'gate') buildGate(b)
}
// 教学组团连接桥
for (const z of [-8, 94, 196]) {
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 30), glassMat)
  bridge.position.set(48, 14, z)
  bridge.castShadow = true
  scene.add(bridge)
}

// 水景
const pondRim = new THREE.Mesh(new THREE.CircleGeometry(1, 48), whiteMat)
pondRim.rotation.x = -Math.PI / 2
pondRim.scale.set(47, 26, 1)
pondRim.position.set(-83, 0.10, 296)
pondRim.receiveShadow = true
scene.add(pondRim)
const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x5ca4bd, roughness: .18, metalness: .15 }))
pond.rotation.x = -Math.PI / 2
pond.scale.set(43, 22, 1)
pond.position.set(-83, 0.13, 296)
scene.add(pond)

// 南入口广场
pavedRect(-70, 318, 86, 30, 0.08)

// ---------------- 树木 ----------------
function insideBuilding(x, z, margin = 8) {
  for (const b of buildings) {
    if (b.kind === 'area' || b.kind === 'track' || b.kind === 'gate') continue
    if (Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin) return true
  }
  if (Math.abs(x + 255) < 112 && Math.abs(z + 247) < 74) return true
  if (Math.hypot((x + 83) / 56, (z - 296) / 33) < 1.15) return true
  return false
}
const treePositions = []
for (let i = 0; i < 330; i++) {
  const x = rr(-360, 360), z = rr(-333, 333)
  if (!insideBuilding(x, z, 9) && !(Math.abs(z + 152) < 12) && !(Math.abs(z - 327) < 9)) treePositions.push([x, z, rr(.8, 1.3)])
}
// 道路边明确种树
for (const s of [-1, 1]) {
  for (let t = -320; t <= 320; t += 24) {
    if (Math.abs(t - 0) > 20) treePositions.push([s * 366, t, .9])
    if (Math.abs(t + 70) > 20) treePositions.push([s * 330, t, .85])
  }
}
const trunkGeo = new THREE.CylinderGeometry(.32, .48, 4, 6)
const leafGeo = new THREE.IcosahedronGeometry(3.2, 1)
const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length)
const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ roughness: 1 }), treePositions.length * 3)
const dummy = new THREE.Object3D()
let leafIndex = 0
for (let i = 0; i < treePositions.length; i++) {
  const [x, z, s] = treePositions[i]
  dummy.position.set(x, 2 * s, z); dummy.scale.set(s, s, s); dummy.updateMatrix()
  trunks.setMatrixAt(i, dummy.matrix)
  for (let k = 0; k < 3; k++) {
    dummy.position.set(x + rr(-2.6, 2.6), (5.3 + k * 1.25) * s, z + rr(-2.4, 2.4))
    const size = rr(.8, 1.2) * s
    dummy.scale.set(size, size * .9, size)
    dummy.updateMatrix()
    leaves.setMatrixAt(leafIndex, dummy.matrix)
    leaves.setColorAt(leafIndex, new THREE.Color([0x557a4e, 0x63875b, 0x6d8e61, 0x4d704a][Math.floor(rand() * 4)]))
    leafIndex++
  }
}
trunks.castShadow = false
leaves.castShadow = false
scene.add(trunks, leaves)

// ---------------- UI / 交互 ----------------
const data = buildings.filter(b => b.kind !== 'box' || b.d !== undefined)
const byName = new Map(data.map(b => [b.name, b]))
const listEl = document.querySelector('#buildingList')
const searchEl = document.querySelector('#search')
const countEl = document.querySelector('#buildingCount')
const focusCard = document.querySelector('#focusCard')
const focusName = document.querySelector('#focusName')
const focusMeta = document.querySelector('#focusMeta')
const pinsRoot = document.createElement('div')
pinsRoot.className = 'pins'
document.querySelector('#app').appendChild(pinsRoot)

let currentName = ''
let flight = null
let dragged = false

function metaFor(b) {
  if (!b) return ''
  if (b.kind === 'track') return '标准田径场 · 足球场'
  if (b.kind === 'gate') return '校园出入口'
  if (b.kind === 'area') return '已建成生活组团'
  return `${b.floors || 0}F · ${b.h}m`
}

function matches(b, q) {
  return !q || b.name.toLowerCase().includes(q.toLowerCase()) || (b.desc || '').toLowerCase().includes(q.toLowerCase())
}
const listed = [...data].sort((a, b) => (Number(!!b.key) - Number(!!a.key)) || a.name.localeCompare(b.name, 'zh-CN'))
function renderList() {
  const q = searchEl.value.trim()
  const items = listed.filter(b => matches(b, q))
  countEl.textContent = `${items.length} 个`
  listEl.replaceChildren(...items.map(b => {
    const btn = document.createElement('button')
    btn.type = 'button'; btn.textContent = b.name; btn.title = `飞近查看：${b.name}`
    btn.classList.toggle('active', b.name === currentName)
    btn.addEventListener('click', () => flyTo(b))
    return btn
  }))
}
renderList()
searchEl.addEventListener('input', renderList)

const pins = []
for (const b of data.filter(b => b.key)) {
  const el = document.createElement('button')
  el.type = 'button'; el.className = 'pin'; el.textContent = b.name
  el.addEventListener('click', () => flyTo(b))
  pinsRoot.appendChild(el)
  pins.push({ el, b })
}

function aspectFactor() {
  const a = window.innerWidth / window.innerHeight
  return a < 1.15 ? Math.min(2.35, 1.12 / a) : 1
}
const views = {
  overview: { pos: [430, 370, 570], target: [0, 8, -10] },
  axis: { pos: [0, 165, 390], target: [0, 8, 30] },
  north: { pos: [110, 255, 170], target: [-55, 6, -225] },
  living: { pos: [350, 190, 300], target: [205, 6, 135] }
}
function hideFocus() {
  focusCard.hidden = true
  currentName = ''
  for (const b of listEl.querySelectorAll('button')) b.classList.remove('active')
  for (const p of pins) p.el.classList.remove('active')
}
function showFocus(b) {
  currentName = b.name
  focusName.textContent = b.name
  focusMeta.textContent = b.desc || metaFor(b)
  focusCard.hidden = false
  for (const x of listEl.querySelectorAll('button')) x.classList.toggle('active', x.textContent === b.name)
  for (const p of pins) p.el.classList.toggle('active', p.b.name === b.name)
}
function setView(name) {
  const v = views[name] || views.overview
  flight = null
  controls.enabled = true
  const target = new THREE.Vector3(...v.target)
  const pos = new THREE.Vector3(...v.pos)
  const dir = pos.clone().sub(target)
  camera.position.copy(target).add(dir.multiplyScalar(aspectFactor()))
  controls.target.copy(target)
  hideFocus()
  controls.update()
}
function flyTo(b) {
  const isArea = b.kind === 'area'
  const h = isArea ? 0 : b.h
  const center = new THREE.Vector3(b.x, isArea ? 4 : h * .36, b.z)
  const span = Math.max(b.w || 0, b.d || 0, h || 0, 1)
  const distance = Math.max(28, span * (b.kind === 'track' ? 1.25 : 1.7) + 14)
  const dir = new THREE.Vector3(.55, .34, 1).normalize()
  const toPos = center.clone().add(dir.multiplyScalar(distance * aspectFactor()))
  flight = {
    start: performance.now(), duration: 900,
    fromPos: camera.position.clone(), fromTarget: controls.target.clone(),
    toPos, toTarget: center.clone()
  }
  controls.enabled = false
  showFocus(b)
}
document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => {
  setView(btn.dataset.view)
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b === btn))
}))
document.querySelector('#focusBack').addEventListener('click', () => {
  setView('overview')
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === 'overview'))
})
document.querySelector('#resetView').addEventListener('click', () => {
  setView('overview')
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === 'overview'))
})

function zoomBy(f) {
  const dir = camera.position.clone().sub(controls.target)
  const next = Math.max(controls.minDistance, Math.min(controls.maxDistance, dir.length() * f))
  camera.position.copy(controls.target).add(dir.setLength(next))
  controls.update(); flight = null
}
document.querySelector('#zoomIn').addEventListener('click', () => zoomBy(.83))
document.querySelector('#zoomOut').addEventListener('click', () => zoomBy(1.20))

// 资料弹窗
const sourceModal = document.querySelector('#sourceModal')
function openSource(e) { if (e) e.preventDefault(); sourceModal.hidden = false }
document.querySelector('#sourceBtn').addEventListener('click', openSource)
document.querySelector('#sourceLink').addEventListener('click', openSource)
document.querySelector('#closeSource').addEventListener('click', () => sourceModal.hidden = true)
sourceModal.addEventListener('click', e => { if (e.target === sourceModal) sourceModal.hidden = true })
window.addEventListener('keydown', e => { if (e.key === 'Escape') sourceModal.hidden = true })

// 相机与标签
function updateLabels() {
  const w = window.innerWidth, h = window.innerHeight
  const v = new THREE.Vector3()
  const used = []
  for (const p of pins) {
    v.set(p.b.x, p.b.kind === 'area' ? 12 : Math.max(p.b.h * .55, 2), p.b.z).project(camera)
    let visible = v.z < 1 && v.z > -1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.08 && v.y < 1.08
    let left = 0, top = 0, box = null
    if (visible) {
      left = (v.x * .5 + .5) * w
      top = (-v.y * .5 + .5) * h
      const width = Math.max(54, p.b.name.length * 10 + 22)
      box = [left - width / 2, top - 24, left + width / 2, top]
      if (used.some(r => !(box[2] < r[0] || box[0] > r[2] || box[3] < r[1] || box[1] > r[3]))) visible = false
    }
    p.el.hidden = !visible
    if (visible) {
      used.push(box)
      p.el.style.left = left + 'px'
      p.el.style.top = top + 'px'
    }
  }
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
}
window.addEventListener('resize', resize)
setView('overview')

let first = true
function animate(now) {
  requestAnimationFrame(animate)
  if (flight) {
    const t = Math.min(1, (now - flight.start) / flight.duration)
    const e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    camera.position.lerpVectors(flight.fromPos, flight.toPos, e)
    controls.target.lerpVectors(flight.fromTarget, flight.toTarget, e)
    if (t >= 1) { flight = null; controls.enabled = true }
  }
  controls.update()
  updateLabels()
  renderer.render(scene, camera)
  if (first) {
    first = false
    setTimeout(() => { loading.classList.add('done') }, 500)
  }
}
requestAnimationFrame(animate)
