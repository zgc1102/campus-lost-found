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
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1, 2600)
camera.position.set(780, 700, 1760)

const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0, 10, 350)
controls.enableDamping = true
controls.dampingFactor = 0.07
controls.enablePan = true
controls.screenSpacePanning = false
controls.minDistance = 20
controls.maxDistance = 2400
controls.maxPolarAngle = Math.PI * 0.49
controls.minPolarAngle = 0.10
controls.rotateSpeed = 0.65
controls.zoomSpeed = 0.9
controls.update()

scene.add(new THREE.HemisphereLight(0xdcecfa, 0x586457, 1.45))
const sun = new THREE.DirectionalLight(0xfff0d2, 2.3)
sun.position.set(-420, 560, 420)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.left = -820
sun.shadow.camera.right = 820
sun.shadow.camera.top = 820
sun.shadow.camera.bottom = -820
sun.shadow.camera.near = 50
sun.shadow.camera.far = 2200
sun.shadow.bias = -0.00045
sun.shadow.normalBias = 0.55
scene.add(sun)
const fill = new THREE.DirectionalLight(0xc3d9f0, 0.42)
fill.position.set(380, 200, -420)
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
  }, 9, 10)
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
  }, 9, 10)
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

const grassMat = new THREE.MeshStandardMaterial({ map: grassTexture(), color: 0xc6d1b7, roughness: 1 })
const paverMat = new THREE.MeshStandardMaterial({ map: paverTexture(), color: 0xe5ddce, roughness: 1 })
const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(), color: 0x777b7c, roughness: 1 })
const roofMat = new THREE.MeshStandardMaterial({ color: 0x575f61, roughness: 0.86, metalness: 0.05 })
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e7df, roughness: 0.78 })
const darkMat = new THREE.MeshStandardMaterial({ color: 0x314650, roughness: 0.5, metalness: 0.15 })
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x65503d, roughness: 1 })
const futureMat = new THREE.MeshStandardMaterial({ color: 0x8fc1da, transparent: true, opacity: 0.38, roughness: 0.4, metalness: 0.15, depthWrite: false })
const craneMat = new THREE.MeshStandardMaterial({ color: 0xd78631, roughness: 0.65, metalness: 0.15 })
const edgeMat = new THREE.LineBasicMaterial({ color: 0xa9d9ea, transparent: true, opacity: 0.55 })
const signMatBoard = new THREE.MeshStandardMaterial({ color: 0xf0eee6, roughness: 0.7 })

function addEdges(mesh) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat)
  edges.position.copy(mesh.position)
  edges.rotation.copy(mesh.rotation)
  edges.scale.copy(mesh.scale)
  scene.add(edges)
}

// ---------------- 地面、道路、河流 ----------------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2600), grassMat)
ground.rotation.x = -Math.PI / 2
ground.position.set(0, -0.10, 450)
ground.receiveShadow = true
scene.add(ground)

function pavedRect(x, z, w, d, y = 0.04, mat = paverMat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  scene.add(m)
  return m
}
function road(x, z, w, d, y = 0.065) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  scene.add(m)
}
function lane(x, z, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xf0eee2, transparent: true, opacity: 0.55 }))
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.078, z)
  scene.add(m)
}

// 主要外部道路（与三期总平面及一期二期校园平面图关系一致）
road(0, -410, 1340, 26)
road(-405, 220, 24, 1480)
road(408, 220, 20, 1480)
road(0, -152, 790, 18)
road(0, -338, 760, 12)
road(0, 1082, 1280, 23)
road(-198, 650, 132, 12, 0.085)
road(-135, 715, 12, 570, 0.075)
addGreenStrip(-190, 632, 96, 9)
addGreenStrip(-190, 668, 96, 9)

// 三期内部道路
road(-342, 0, 14, 660)
road(348, 0, 12, 680)
road(0, 327, 700, 12)

for (const z of [-423, -397, 1070, 1094]) lane(0, z, 1300, .5)
for (const x of [-417, -393, 398, 418]) lane(x, 220, .5, 1480)
lane(0, -143, 780, .45)
lane(0, -161, 780, .45)
lane(0, 321, 700, .45)

// 一期二期内部道路 / 步道
pavedRect(30, 545, 210, 65, 0.045)
pavedRect(30, 760, 260, 45, 0.045)
pavedRect(30, 900, 210, 100, 0.05)
pavedRect(30, 1035, 130, 25, 0.08)
pavedRect(-60, 760, 120, 55, 0.05)
pavedRect(120, 900, 210, 110, 0.045)

// 北侧校内道路（原蓝色区域按用户指正改为马路）
road(0, 376, 1000, 30, 0.075)
lane(0, 362, 1000, .45)
lane(0, 390, 1000, .45)

// 三期未来范围的淡蓝色覆盖与虚线边界
const hatch = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(107,173,207,.20)'
  ctx.lineWidth = 2
  for (let i = -h; i < w + h; i += 28) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke()
  }
}, 5, 5)
const futurePatch = new THREE.Mesh(new THREE.PlaneGeometry(760, 700), new THREE.MeshBasicMaterial({ map: hatch, transparent: true, opacity: 0.75, depthWrite: false }))
futurePatch.rotation.x = -Math.PI / 2
futurePatch.position.set(0, 0.095, -5)
scene.add(futurePatch)
function dashedRect(x, z, w, d, color = 0xa8d6e8) {
  const pts = [new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, 0, -d / 2), new THREE.Vector3(w / 2, 0, d / 2), new THREE.Vector3(-w / 2, 0, d / 2), new THREE.Vector3(-w / 2, 0, -d / 2)]
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color, dashSize: 7, gapSize: 5, transparent: true, opacity: 0.75 }))
  line.computeLineDistances()
  line.position.set(x, 0.12, z)
  scene.add(line)
}
dashedRect(0, 0, 730, 670)

// ---------------- 运动场、篮球场 ----------------
function makeTrackTexture() {
  return canvasTexture(1024, 700, (ctx, w, h) => {
    ctx.fillStyle = '#779a61'; ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(210,230,170,.10)' : 'rgba(20,60,30,.10)'
      ctx.fillRect(0, i * h / 18, w, h / 18)
    }
    ctx.fillStyle = '#b55d4a'
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 470, 310, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#779a61'
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 372, 216, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,235,220,.70)'; ctx.lineWidth = 2
    for (let i = 0; i < 8; i++) {
      const r = 1 - i * .035
      ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 466 * r, 305 * r, 0, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(245,250,230,.65)'; ctx.lineWidth = 3
    ctx.strokeRect(w / 2 - 160, h / 2 - 104, 320, 208)
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2 - 104); ctx.lineTo(w / 2, h / 2 + 104); ctx.stroke()
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2); ctx.stroke()
  }, 1, 1)
}
function addTrack(x, z, w, d, opacity = 1) {
  const mat = new THREE.MeshStandardMaterial({ map: makeTrackTexture(), roughness: 0.95, transparent: opacity < 1, opacity })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.055, z)
  m.receiveShadow = true
  scene.add(m)
  return m
}
// 三期体育场
addTrack(-255, -247, 215, 138, 0.46)
// 一期二期运动场
addTrack(0, 605, 185, 112, 1)
// 篮球场
const basketballTex = canvasTexture(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#779a61'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#a05d44'; ctx.fillRect(40, 40, w - 80, h - 80)
  ctx.strokeStyle = 'rgba(255,245,220,.88)'; ctx.lineWidth = 5
  ctx.strokeRect(40, 40, w - 80, h - 80)
  ctx.beginPath(); ctx.moveTo(w / 2, 40); ctx.lineTo(w / 2, h - 40); ctx.stroke()
  ctx.beginPath(); ctx.arc(w / 2, 40, 55, 0, Math.PI); ctx.stroke()
  ctx.beginPath(); ctx.arc(w / 2, h - 40, 55, Math.PI, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,245,220,.75)'; ctx.lineWidth = 4
  ctx.strokeRect(w / 2 - 70, h / 2 - 80, 140, 160)
}, 1, 1)
const basketball = new THREE.Mesh(new THREE.PlaneGeometry(60, 92), new THREE.MeshStandardMaterial({ map: basketballTex, roughness: .9 }))
basketball.rotation.x = -Math.PI / 2
basketball.position.set(100, .06, 605)
scene.add(basketball)

// ---------------- 建筑纹理 ----------------
function facadeTexture(b) {
  const floors = Math.max(1, b.floors || Math.round(b.h / 4))
  const cols = Math.max(2, Math.round(b.w / 6))
  const style = b.style || 'grid'
  const palette = {
    redbrick: ['#9c4735', '#304b5a', '#f0eee6'],
    redbrickPlain: ['#9c4735', '#304b5a', '#f0eee6'],
    dorm: ['#a34b37', '#2c4350', '#f0e5d1'],
    training: ['#a64a38', '#3d5d70', '#f0eee6'],
    comprehensive: ['#e0ddd3', '#456478', '#ad4d3e'],
    canteen: ['#e4dfd2', '#476677', '#b25040'],
    library: ['#e0ded5', '#345d78', '#a84e3c'],
    report: ['#d9d0bf', '#405c6d', '#b04f3d'],
    meeting: ['#d8d0c1', '#4e6e7f', '#b05442'],
    grid: ['#e6e5dd', '#4e7087', '#a6a7a2']
  }[style] || ['#e6e5dd', '#4e7087', '#a6a7a2']
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = palette[0]; ctx.fillRect(0, 0, w, h)
    const fh = h / floors
    const cw = w / cols
    if (style === 'redbrick' || style === 'redbrickPlain') {
      // 红砖 + 白色竖向遮阳/窗框（参考 1号教学楼）
      for (let f = 0; f < floors; f++) {
        const y = h - (f + 1) * fh
        ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, y, w, fh * .05)
        ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, y + fh * .93, w, fh * .07)
      }
      for (let c = 0; c < cols; c++) {
        const x = c * cw
        ctx.fillStyle = palette[1]; ctx.fillRect(x + cw * .30, fh * .15, cw * .40, h - fh * .55)
        if (style === 'redbrick') { ctx.fillStyle = palette[2]; ctx.fillRect(x + cw * .18, 0, cw * .09, h); ctx.fillRect(x + cw * .73, 0, cw * .09, h) }
      }
    } else if (style === 'dorm') {
      for (let f = 0; f < floors; f++) {
        const y = h - (f + 1) * fh
        ctx.fillStyle = 'rgba(255,248,232,.30)'; ctx.fillRect(0, y + fh * .66, w, fh * .20)
        for (let c = 0; c < cols; c++) {
          const x = c * cw
          ctx.fillStyle = palette[1]; ctx.fillRect(x + cw * .26, y + fh * .18, cw * .48, fh * .50)
          ctx.fillStyle = palette[2]; ctx.fillRect(x + cw * .17, y + fh * .78, cw * .66, fh * .10)
        }
      }
    } else {
      for (let f = 0; f < floors; f++) {
        const y = h - (f + 1) * fh
        if (style === 'training' || style === 'comprehensive') {
          ctx.fillStyle = palette[2]; ctx.fillRect(0, y + fh * .82, w, fh * .10)
        }
        for (let c = 0; c < cols; c++) {
          const x = c * cw
          const inset = .22
          ctx.fillStyle = palette[1]
          ctx.fillRect(x + cw * inset, y + fh * .18, cw * (1 - inset * 2), fh * .60)
          ctx.fillStyle = palette[0]
          ctx.fillRect(x + cw * (inset + .12), y + fh * .24, cw * .13, fh * .48)
          ctx.fillStyle = 'rgba(255,255,255,.10)'
          ctx.fillRect(0, y, w, fh * .05)
        }
      }
    }
    // 砖缝/颗粒
    if (style === 'redbrick' || style === 'redbrickPlain') {
      ctx.strokeStyle = 'rgba(60,25,20,.12)'; ctx.lineWidth = 1
      for (let y = 0; y < h; y += 9) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke() }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rand() > .5 ? 'rgba(255,220,180,.04)' : 'rgba(40,20,15,.06)'
        ctx.fillRect(rand() * w, rand() * h, rr(3, 9), 2)
      }
    } else {
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = rand() > .5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.035)'
        ctx.fillRect(rand() * w, rand() * h, rr(1, 4), rr(1, 3))
      }
    }
  }, 1, 1)
}

function boxMesh(b, x, z, w, d, h, material, y0 = 0) {
  const geo = new THREE.BoxGeometry(w, h, d)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.set(x, y0 + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

function ghostBox(b, x, z, w, d, h, y0 = 0, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), futureMat)
  mesh.position.set(x, y0 + h / 2, z)
  mesh.castShadow = false
  parent.add(mesh)
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat)
  edges.position.copy(mesh.position)
  parent.add(edges)
  return mesh
}

function buildParking(b) {
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x50534d, roughness: .95 })
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf0eee2, transparent: true, opacity: .7 })
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), asphalt)
  lot.rotation.x = -Math.PI / 2; lot.position.set(b.x, .065, b.z); lot.receiveShadow = true; scene.add(lot)
  for (let i = -Math.floor(b.w / 4); i <= Math.floor(b.w / 4); i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(.28, b.d - 3), lineMat)
    line.rotation.x = -Math.PI / 2; line.position.set(b.x + i * 4, .075, b.z); scene.add(line)
  }
  const carMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c4, roughness: .55, metalness: .2 })
  for (let i = -3; i <= 3; i += 2) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 5.0), carMat)
    car.position.set(b.x + i * 8, .8, b.z); car.castShadow = true; scene.add(car)
  }
}

function buildGarden(b) {
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), grassMat)
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(b.x, .07, b.z); scene.add(lawn)
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, b.d - 12), paverMat)
  path.rotation.x = -Math.PI / 2; path.position.set(b.x, .075, b.z); scene.add(path)
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7a5b3c, roughness: .9 })
  for (const z of [b.z - b.d * .28, b.z + b.d * .28]) {
    for (const x of [b.x - 5.5, b.x + 5.5]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, .6, 1.2), benchMat)
      bench.position.set(x, .65, z); bench.castShadow = true; scene.add(bench)
    }
  }
  for (let i = 0; i < 18; i++) {
    const flower = new THREE.Mesh(new THREE.SphereGeometry(.4, 6, 5), new THREE.MeshStandardMaterial({ color: [0xd76a5a, 0xe6c766, 0xc57aa0][i % 3], roughness: .8 }))
    flower.position.set(b.x + (i % 2 ? -1 : 1) * (2.8 + (i % 5) * .9), .45, b.z - b.d / 2 + 8 + i * 2.6)
    scene.add(flower)
  }
}

function addGreenStrip(x, z, w, d) {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), grassMat)
  strip.rotation.x = -Math.PI / 2; strip.position.set(x, .075, z); scene.add(strip)
  for (let i = -Math.floor(w / 12); i <= Math.floor(w / 12); i++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, .55, 1.1), new THREE.MeshStandardMaterial({ color: 0x7a5b3c, roughness: .9 }))
    bench.position.set(x + i * 10, .62, z + 2.8); scene.add(bench)
  }
}

function buildTrainingC(b) {
  const t = 9
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, style: 'training', floors: b.floors || 6 }), roughness: .74 })
  const mats = [side, side, roofMat, roofMat, side, side]
  // C 字形：西侧连廊 + 南北两翼，开口朝东
  boxMesh(b, b.x - b.w / 2 + t / 2, b.z, t, b.d, b.h, mats)
  boxMesh(b, b.x, b.z - b.d / 2 + t / 2, b.w, t, b.h, mats)
  boxMesh(b, b.x, b.z + b.d / 2 - t / 2, b.w, t, b.h, mats)
  // 中间庭院
  const court = new THREE.Mesh(new THREE.PlaneGeometry(b.w - t * 1.6, b.d - t * 1.8), new THREE.MeshStandardMaterial({ color: 0x7c8a70, roughness: 1 }))
  court.rotation.x = -Math.PI / 2
  court.position.set(b.x + 2, .13, b.z)
  scene.add(court)
  // 屋顶压顶
  for (const [x, z, w, d] of [[b.x - b.w / 2 + t / 2, b.z, t, b.d], [b.x, b.z - b.d / 2 + t / 2, b.w, t], [b.x, b.z + b.d / 2 - t / 2, b.w, t]]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 1, d + 1), roofMat)
    cap.position.set(x, b.h + .5, z); scene.add(cap)
  }
  // 东侧开口处入口
  const step = new THREE.Mesh(new THREE.BoxGeometry(3, .8, 12), whiteMat)
  step.position.set(b.x + b.w / 2 + 1.5, .4, b.z); scene.add(step)
}

function buildExistingBlock(b) {
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture(b), roughness: 0.72, metalness: 0.03 })
  const mats = [side, side, roofMat, roofMat, side, side]
  if (b.style === 'comprehensive') {
    // 综合楼：中部大块 + 两端翼楼
    boxMesh(b, b.x, b.z, b.w * .72, b.d, b.h, mats)
    boxMesh(b, b.x - b.w * .38, b.z, b.w * .24, b.d * .72, b.h, mats)
    boxMesh(b, b.x + b.w * .38, b.z, b.w * .24, b.d * .72, b.h, mats)
  } else {
    boxMesh(b, b.x, b.z, b.w, b.d, b.h, mats)
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 1.1, b.d + 1.2), roofMat)
  cap.position.set(b.x, b.h + .5, b.z)
  cap.castShadow = true
  scene.add(cap)
  if (b.h > 32) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(b.w * .28, 2, b.d * .28), darkMat)
    ac.position.set(b.x, b.h + 2, b.z)
    scene.add(ac)
  }
  if (['training', 'comprehensive', 'canteen', 'library', 'report', 'meeting'].includes(b.style)) {
    addEntrance(b, { sign: b.name, steps: b.style === 'training' ? 4 : 5 })
  }
}

function addSteps(x, zFront, width, steps = 6, depth = 2.2, rise = .42, mat = whiteMat) {
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * rise
    const z = zFront + (steps - 1 - i) * depth
    const s = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), mat)
    s.position.set(x, h / 2, z)
    s.castShadow = true; s.receiveShadow = true
    scene.add(s)
  }
}

function addGlassDoors(x, y, z, width, height, text = '') {
  const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, .55), new THREE.MeshStandardMaterial({ color: 0x203b46, roughness: .22, metalness: .35 }))
  glass.position.set(x, y + height / 2, z)
  glass.castShadow = true
  scene.add(glass)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, .45, .9), whiteMat)
  frame.position.set(x, y + height + .2, z)
  scene.add(frame)
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(.35, height, .75), whiteMat)
  mullion.position.set(x, y + height / 2, z + .2)
  scene.add(mullion)
  if (text) {
    const tex = canvasTexture(700, 150, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#4a342c'; ctx.font = '700 92px "Microsoft YaHei", "PingFang SC", sans-serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2)
    }, 1, 1)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width * .7, 22), 4.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
    sign.position.set(x, y + height + 4.0, z + .5)
    scene.add(sign)
  }
}

function addEntrance(b, opts = {}) {
  const doorW = Math.min((b.w || 40) * .42, 32)
  const zFront = b.z + (b.d || 30) / 2
  addSteps(b.x, zFront + .8, doorW + 10, opts.steps || 5, 1.8, .36)
  addGlassDoors(b.x, opts.baseY || 1.8, zFront + .15, doorW, 7.5, opts.sign || '')
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(doorW + 20, .9, 9), roofMat)
  canopy.position.set(b.x, opts.baseY ? opts.baseY + 9.2 : 9.6, zFront + 3)
  canopy.castShadow = true
  scene.add(canopy)
}

function addPhotoPanel(url, width, height, x, y, z) {
  const tex = new THREE.TextureLoader().load(url)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
  panel.position.set(x, y, z)
  scene.add(panel)
  return panel
}

function buildMainTeaching(b) {
  const h = b.h
  const hallW = 62
  const wingW = (b.w - hallW) / 2
  const wingX = b.x - (b.w / 2 - wingW / 2)
  const wingX2 = b.x + (b.w / 2 - wingW / 2)
  const red = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, style: 'redbrick', floors: 8 }), roughness: .75 })
  const redPlain = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, style: 'redbrickPlain', floors: 8 }), roughness: .75 })
  const redMats = [red, red, roofMat, roofMat, red, red]
  const plainMats = [redPlain, redPlain, roofMat, roofMat, redPlain, redPlain]
  // 两侧红砖翼楼（白色竖向窗框）
  boxMesh(b, wingX, b.z, wingW, b.d, h, redMats)
  boxMesh(b, wingX2, b.z, wingW, b.d, h, plainMats)
  // 白色中央潮白讲堂
  boxMesh(b, b.x, b.z + 2, hallW, b.d * .86, h - 4, [whiteMat, whiteMat, roofMat, roofMat, whiteMat, whiteMat])
  // 潮白讲堂：公开正面照（只取白色门厅/玻璃门/标识）+ 3D 宽台阶 + 立面收口
  const photoTex = new THREE.TextureLoader().load('./assets/photo-chaobai-facade.jpg')
  photoTex.colorSpace = THREE.SRGBColorSpace
  photoTex.anisotropy = 8
  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(52, 24.4), new THREE.MeshBasicMaterial({ map: photoTex, toneMapped: false }))
  photoPlane.position.set(b.x, 16.2, b.z + b.d / 2 + 1.0)
  scene.add(photoPlane)
  addSteps(b.x, b.z + b.d / 2 + 1.6, 54, 8, 2.5, .42, new THREE.MeshStandardMaterial({ color: 0xdcd8cd, roughness: .95 }))
  // 侧翼竖向“一号教学楼”标识（对应日景照片）
  const nameTex = canvasTexture(180, 680, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#ece6d8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = '700 105px "Microsoft YaHei", "PingFang SC", sans-serif'
    ;[...'一号教学楼'].forEach((c, i) => ctx.fillText(c, w / 2, 80 + i * 150))
  }, 1, 1)
  const nameSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 13), new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, toneMapped: false }))
  nameSign.position.set(wingX - wingW * .18, 22, b.z + b.d / 2 + .8)
  scene.add(nameSign)
  // 1号教学楼前的小花园
  for (const sx of [-58, 58]) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(32, 1.1, 7), new THREE.MeshStandardMaterial({ color: 0x4f7342, roughness: 1 }))
    bed.position.set(b.x + sx, .55, b.z + b.d / 2 + 14); bed.castShadow = true; scene.add(bed)
    for (let i = 0; i < 10; i++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(.36, 6, 5), new THREE.MeshStandardMaterial({ color: [0xd76a5a, 0xe6c766, 0xc57aa0][i % 3], roughness: .8 }))
      fl.position.set(b.x + sx - 14 + i * 3.1, 1.25, b.z + b.d / 2 + 14 + (i % 2 ? 1.4 : -1.4)); scene.add(fl)
    }
  }
  // 屋顶收口
  const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 1.2, b.d + 1.2), roofMat)
  cap.position.set(b.x, h + .5, b.z)
  cap.castShadow = true
  scene.add(cap)
  // 顶部设备
  const ac = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 15), darkMat)
  ac.position.set(b.x, h + 2.2, b.z)
  scene.add(ac)
}

function verticalSignTexture(text) {
  return canvasTexture(220, 900, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(242,239,230,.94)'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#3e4c52'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = '700 126px "Microsoft YaHei", "PingFang SC", sans-serif'
    const chars = [...text]
    chars.forEach((c, i) => ctx.fillText(c, w / 2, 100 + i * 150))
  }, 1, 1)
}

function buildDormU(b) {
  const t = 8
  const h = b.h
  const open = b.open || 'south'
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, style: 'dorm', floors: b.floors || 9 }), roughness: .77 })
  const mats = [side, side, roofMat, roofMat, side, side]
  const bars = []
  let signX = b.x - b.w / 2 + t / 2
  let signZ = b.z + b.d / 2 + .12
  let signRot = 0
  if (open === 'south') {
    // 北侧后横楼，东西两翼，开口朝南
    bars.push([b.x, b.z - b.d / 2 + t / 2, b.w, t], [b.x - b.w / 2 + t / 2, b.z, t, b.d], [b.x + b.w / 2 - t / 2, b.z, t, b.d])
    addSteps(b.x, b.z + b.d / 2 + .8, 12, 3, 1.2, .3)
    addGlassDoors(b.x, .9, b.z + b.d / 2 + .2, 8, 4.5)
  } else if (open === 'north') {
    // 南侧后横楼，东西两翼，开口朝北
    bars.push([b.x, b.z + b.d / 2 - t / 2, b.w, t], [b.x - b.w / 2 + t / 2, b.z, t, b.d], [b.x + b.w / 2 - t / 2, b.z, t, b.d])
    signZ = b.z + b.d / 2 + .12
    addSteps(b.x, b.z - b.d / 2 - .8, 12, 3, 1.2, .3)
    addGlassDoors(b.x, .9, b.z - b.d / 2 - .2, 8, 4.5)
  } else if (open === 'east') {
    // 西侧后横楼，南北两翼，开口朝东（朝学生食堂）
    bars.push([b.x - b.w / 2 + t / 2, b.z, t, b.d], [b.x, b.z - b.d / 2 + t / 2, b.w, t], [b.x, b.z + b.d / 2 - t / 2, b.w, t])
    signX = b.x - b.w / 2 + t + 4
    signZ = b.z + b.d / 2 + .12
    // 东侧入口
    const step = new THREE.Mesh(new THREE.BoxGeometry(3, .9, 12), whiteMat)
    step.position.set(b.x + b.w / 2 + 1.5, .45, b.z); scene.add(step)
    addGlassDoors(b.x + b.w / 2 + .15, .9, b.z + .1, 8, 4.5)
  } else if (open === 'west') {
    // 东侧后横楼，南北两翼，开口朝西（朝学生食堂 / 运动场）
    bars.push([b.x + b.w / 2 - t / 2, b.z, t, b.d], [b.x, b.z - b.d / 2 + t / 2, b.w, t], [b.x, b.z + b.d / 2 - t / 2, b.w, t])
    signX = b.x + b.w / 2 - t - 4
    signZ = b.z + b.d / 2 + .12
    const step = new THREE.Mesh(new THREE.BoxGeometry(3, .9, 12), whiteMat)
    step.position.set(b.x - b.w / 2 - 1.5, .45, b.z); scene.add(step)
    addGlassDoors(b.x - b.w / 2 - .15, .9, b.z + .1, 8, 4.5)
  }
  bars.forEach(([x, z, w, d]) => boxMesh(b, x, z, w, d, h, mats))
  // 内侧庭院地面
  const court = new THREE.Mesh(new THREE.PlaneGeometry(b.w - t * 1.6, b.d - t * 1.5), new THREE.MeshStandardMaterial({ color: 0x6b8660, roughness: 1 }))
  court.rotation.x = -Math.PI / 2
  court.position.set(b.x, .12, b.z)
  scene.add(court)
  // 屋顶压顶
  for (const [x, z, w, d] of bars) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 1, d + 1), roofMat)
    cap.position.set(x, h + .5, z); scene.add(cap)
  }
  // 立面竖向楼号牌
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 14), new THREE.MeshBasicMaterial({ map: verticalSignTexture(b.signText), transparent: true }))
  sign.position.set(signX, h * .64, signZ)
  sign.rotation.y = signRot
  scene.add(sign)
}

function buildLibrary(b) {
  const t = 12
  const h = b.h
  const side = new THREE.MeshStandardMaterial({ map: facadeTexture({ ...b, style: 'redbrick', floors: b.floors || 5 }), roughness: .78 })
  const mats = [side, side, roofMat, roofMat, side, side]
  // 红砖方形楼，中间方形中庭
  boxMesh(b, b.x, b.z - b.d / 2 + t / 2, b.w, t, h, mats)
  boxMesh(b, b.x, b.z + b.d / 2 - t / 2, b.w, t, h, mats)
  boxMesh(b, b.x - b.w / 2 + t / 2, b.z, t, b.d - t * 2, h, mats)
  boxMesh(b, b.x + b.w / 2 - t / 2, b.z, t, b.d - t * 2, h, mats)
  const court = new THREE.Mesh(new THREE.PlaneGeometry(b.w - t * 2, b.d - t * 2), new THREE.MeshStandardMaterial({ color: 0x708867, roughness: 1 }))
  court.rotation.x = -Math.PI / 2
  court.position.set(b.x, .12, b.z)
  scene.add(court)
  for (const [x, z, w, d] of [[b.x, b.z - b.d / 2 + t / 2, b.w, t], [b.x, b.z + b.d / 2 - t / 2, b.w, t], [b.x - b.w / 2 + t / 2, b.z, t, b.d - t * 2], [b.x + b.w / 2 - t / 2, b.z, t, b.d - t * 2]]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 1, d + 1), roofMat)
    cap.position.set(x, h + .5, z); scene.add(cap)
  }
  addEntrance(b, { sign: '图书馆', steps: 5 })
}

function buildLockers(b) {
  const g = new THREE.Group()
  const body = new THREE.MeshStandardMaterial({ color: 0xd8b24f, roughness: .65, metalness: .15 })
  const door = new THREE.MeshStandardMaterial({ color: 0xe9dfc3, roughness: .55, metalness: .1 })
  for (let i = 0; i < 5; i++) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(b.w / 5 - 1.2, 5.8, b.d), body)
    bank.position.set((i - 2) * (b.w / 5), 2.9, 0); bank.castShadow = true; g.add(bank)
    for (let j = 0; j < 3; j++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(b.w / 5 - 2.4, 1.35, .25), door)
      d.position.set((i - 2) * (b.w / 5), 1.35 + j * 1.55, b.d / 2 + .14); g.add(d)
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2, .7, b.d + 2.4), roofMat)
  roof.position.set(0, 6.2, 0); g.add(roof)
  const signTex = canvasTexture(700, 140, (ctx, w, h) => {
    ctx.fillStyle = '#26353c'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f4e4b0'; ctx.font = '700 86px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('快递柜', w / 2, h / 2 + 3)
  }, 1, 1)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), new THREE.MeshStandardMaterial({ map: signTex, roughness: .7 }))
  sign.position.set(0, 7.6, b.d / 2 + .7); g.add(sign)
  g.position.set(b.x, 0, b.z); scene.add(g)
}

function buildDome(b) {
  const base = boxMesh(b, b.x, b.z, b.w * .95, b.d * .9, 5, [whiteMat, whiteMat, roofMat, roofMat, whiteMat, whiteMat])
  const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(b.w, b.d) * .5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0eee5, roughness: .65 }))
  dome.scale.y = .52
  dome.position.set(b.x, 5, b.z)
  dome.castShadow = true
  scene.add(dome)
  // 气膜分缝
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    const rib = new THREE.Mesh(new THREE.BoxGeometry(.5, 13, .5), new THREE.MeshStandardMaterial({ color: 0xc7c3b6, roughness: .8 }))
    rib.position.set(b.x + Math.cos(a) * b.w * .24, 8, b.z + Math.sin(a) * b.d * .22)
    rib.rotation.z = Math.cos(a) * .35
    scene.add(rib)
  }
}

function signTexture(text) {
  return canvasTexture(900, 150, (ctx, w, h) => {
    ctx.fillStyle = '#f0eee6'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#b08b54'; ctx.lineWidth = 6; ctx.strokeRect(7, 7, w - 14, h - 14)
    ctx.fillStyle = '#273b45'; ctx.font = '700 96px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2 + 3)
  }, 1, 1)
}

function buildStone(b) {
  const g = new THREE.Group()
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a9b88, roughness: 1 })
  const rocks = [
    [-11, 2.8, 0, 7.5], [-4, 3.4, 1, 8.4], [4, 3.0, -1, 7.8], [11, 2.4, 0, 6.6], [0, 1.6, 4, 5.2]
  ]
  for (const [x, y, z, r] of rocks) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat)
    rock.scale.set(1.15, .58, 1)
    rock.position.set(x, y, z)
    rock.rotation.set(Math.random() * .4, Math.random() * 2, Math.random() * .3)
    rock.castShadow = true; rock.receiveShadow = true
    g.add(rock)
  }
  const textTex = canvasTexture(1200, 300, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#4a2d22'; ctx.font = '700 190px "STKaiti", "KaiTi", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北京城市学院', w / 2, h / 2)
  }, 1, 1)
  const text = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshBasicMaterial({ map: textTex, transparent: true, toneMapped: false }))
  text.position.set(0, 5.6, 8.3)
  g.add(text)
  g.position.set(b.x, 0, b.z)
  scene.add(g)
}

function buildWestGate(b) {
  const g = new THREE.Group()
  const cream = new THREE.MeshStandardMaterial({ color: 0xefe9dd, roughness: .8 })
  const red = new THREE.MeshStandardMaterial({ color: 0x9a4c3c, roughness: .8 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x273b45, roughness: .25, metalness: .35 })
  // 门房主体：奶白色框架 + 玻璃
  const base = new THREE.Mesh(new THREE.BoxGeometry(22, 5.8, 9), cream); base.position.set(0, 2.9, 0); base.castShadow = true; g.add(base)
  for (let i = -2; i <= 2; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, .25), glass)
    win.position.set(i * 4.2, 3.0, 4.65); g.add(win)
  }
  // 两侧门柱
  for (const x of [-11.5, 11.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.3, 7.5, 1.3), cream); col.position.set(x, 3.75, 4.6); g.add(col)
  }
  // 红砖学校标识塔
  const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 5.8, 8), red); tower.position.set(0, 9.0, 0); tower.castShadow = true; g.add(tower)
  const signTex = canvasTexture(1200, 560, (ctx, w, h) => {
    ctx.fillStyle = '#9a4c3c'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f3e8c8'; ctx.font = '700 150px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北京城市学院', w / 2 + 45, 190)
    ctx.font = '600 76px Arial, sans-serif'; ctx.fillText('Beijing City University', w / 2 + 45, 370)
    ctx.beginPath(); ctx.arc(140, 280, 92, 0, Math.PI * 2); ctx.fillStyle = '#e6d8ad'; ctx.fill()
    ctx.lineWidth = 12; ctx.strokeStyle = '#f3e8c8'; ctx.stroke()
    ctx.fillStyle = '#9a4c3c'; ctx.font = '700 78px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北城', 140, 280)
  }, 1, 1)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 5.8), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }))
  sign.position.set(0, 8.9, 4.12); g.add(sign)
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 5.8), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }))
  signBack.position.set(0, 8.9, -4.12); signBack.rotation.y = Math.PI; g.add(signBack)
  // 雨棚与顶檐
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(27, .8, 11), roofMat); canopy.position.set(0, 6.4, 1.5); canopy.castShadow = true; g.add(canopy)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(15, .9, 9), roofMat); roof.position.set(0, 12.2, 0); roof.castShadow = true; g.add(roof)
  g.position.set(b.x, 0, b.z); g.rotation.y = b.ry || 0
  scene.add(g)
}

function buildGate(b) {
  if (b.name === '西门') return buildWestGate(b)
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(4.4, 11, 4.4), whiteMat)
    p.position.set(s * 13, 5.5, 0); p.castShadow = true; g.add(p)
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(36, 4.2, 6), whiteMat)
  beam.position.set(0, 12.7, 0); beam.castShadow = true; g.add(beam)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.9), new THREE.MeshStandardMaterial({ map: signTexture('北京城市学院'), roughness: .7 }))
  sign.position.set(0, 12.7, 3.25); g.add(sign)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(39, 1, 8.5), roofMat)
  roof.position.set(0, 15.2, 0); roof.castShadow = true; g.add(roof)
  g.position.set(b.x, 0, b.z); g.rotation.y = b.ry || 0
  scene.add(g)
}

function buildCrane(x, z) {
  const g = new THREE.Group()
  const mast = new THREE.Mesh(new THREE.BoxGeometry(3, 78, 3), craneMat); mast.position.set(0, 39, 0); g.add(mast)
  const jib = new THREE.Mesh(new THREE.BoxGeometry(64, 2, 2.4), craneMat); jib.position.set(24, 78, 0); g.add(jib)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(18, 2, 2.4), craneMat); counter.position.set(-20, 78, 0); g.add(counter)
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 24, 5), darkMat); hook.position.set(36, 65, 0); g.add(hook)
  const top = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 1), craneMat); top.position.set(0, 82, 0); g.add(top)
  g.position.set(x, 0, z)
  g.traverse(o => { if (o.isMesh) o.castShadow = true })
  scene.add(g)
}

// ---------------- 建筑数据：一期 / 二期（已建成） ----------------
const existingData = [
  { name: '1号教学楼', x: 30, z: 488, w: 184, d: 58, h: 36, floors: 8, style: 'redbrick', kind: 'mainTeaching', key: true, desc: '8层 · 约36m · 2017年新建；红砖 + 白色竖向窗框 + 潮白讲堂大台阶' },
  { name: '潮白讲堂', x: 30, z: 523, w: 62, d: 10, h: 1, kind: 'area', key: true, desc: '1号教学楼中央白色门厅；宽台阶、深色玻璃门、潮白讲堂标识与入口花坛' },
  { name: '综合楼', x: -38, z: 785, w: 96, d: 72, h: 42, floors: 10, style: 'comprehensive', key: true, desc: '10层 · 约42m · 教学与办公综合楼' },
  { name: '会议中心前停车场', x: -178, z: 1052, w: 64, d: 28, h: 1, kind: 'parking', key: true, desc: '会议中心南侧前进场停车场' },
  { name: '综合楼前大石头', x: -38, z: 900, w: 32, d: 16, h: 8, kind: 'stone', key: true, desc: '综合楼前的“北京城市学院”大石头（用户照片）' },
  { name: '6#实训楼停车场', x: -200, z: 440, w: 70, d: 24, h: 1, kind: 'parking', key: true, desc: '6#实训楼北侧停车场' },
  { name: '6#实训楼快递柜', x: -172, z: 460, w: 18, d: 4, h: 6, kind: 'lockers', key: true, desc: '6#实训楼旁快递柜 / 快递区' },
  { name: '6#实训楼', x: -195, z: 488, w: 64, d: 40, h: 26, floors: 6, style: 'training', kind: 'trainingC', key: true, desc: '6层 · C字形实训楼（两翼 + 连廊）' },
  { name: '5#实训楼', x: -195, z: 544, w: 64, d: 40, h: 24, floors: 6, style: 'training', kind: 'trainingC', desc: '6层 · C字形实训楼' },
  { name: '4#实训楼', x: -195, z: 600, w: 64, d: 40, h: 24, floors: 6, style: 'training', kind: 'trainingC', desc: '6层 · C字形实训楼' },
  { name: '3#实训楼', x: -178, z: 800, w: 64, d: 40, h: 24, floors: 6, style: 'training', kind: 'trainingC', desc: '6层 · C字形实训楼（2号北侧）' },
  { name: '2#实训楼', x: -178, z: 930, w: 64, d: 40, h: 24, floors: 6, style: 'training', kind: 'trainingC', desc: '6层 · C字形实训楼，紧邻会议中心' },
  { name: '会议中心', x: -178, z: 1005, w: 70, d: 50, h: 18, floors: 3, style: 'meeting', key: true, desc: '3层 · 会议中心（南侧后退，前设停车场，紧邻2#实训楼）' },
  { name: '学生食堂', x: 126, z: 775, w: 56, d: 104, h: 24, floors: 5, style: 'canteen', key: true, desc: '5层 · 学生食堂，运动场东侧' },
  { name: '图书馆', x: 160, z: 940, w: 74, d: 54, h: 24, floors: 5, style: 'redbrick', kind: 'library', key: true, desc: '5层 · 红砖图书馆，位于校园东南角，屋内有方形中庭' },
  { name: '报告厅', x: 66, z: 940, w: 54, d: 44, h: 18, floors: 3, style: 'report', key: true, desc: '3层 · 报告厅' },
  { name: '气膜馆', x: 0, z: 942, w: 54, d: 46, h: 18, kind: 'dome', key: true, desc: '气膜体育馆“大白”' },
  { name: '运动场', x: 0, z: 605, w: 185, d: 112, h: 1, kind: 'track', key: true, desc: '田径场 / 足球场 / 篮球场' },
  { name: '1号学生公寓', x: 55, z: 840, w: 48, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '1号学生公寓', open: 'east', key: true, desc: '9层 · 学生公寓' },
  { name: '2号学生公寓', x: 55, z: 800, w: 48, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '2号学生公寓', open: 'east', key: true, desc: '9层 · 学生公寓' },
  { name: '3号学生公寓', x: 55, z: 760, w: 48, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '3号学生公寓', open: 'east', key: true, desc: '9层 · 学生公寓' },
  { name: '4号学生公寓', x: 198, z: 840, w: 44, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '4号学生公寓', open: 'west', key: true, desc: '9层 · 学生公寓' },
  { name: '5号学生公寓', x: 198, z: 800, w: 44, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '5号学生公寓', open: 'west', key: true, desc: '9层 · 学生公寓' },
  { name: '6号学生公寓', x: 198, z: 760, w: 44, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '6号学生公寓', open: 'west', key: true, desc: '9层 · 学生公寓' },
  { name: '7号学生公寓', x: 156, z: 590, w: 54, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '7号学生公寓', open: 'west', key: true, desc: '9层 · U 形学生公寓' },
  { name: '8号学生公寓', x: 156, z: 525, w: 54, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '8号学生公寓', open: 'west', key: true, desc: '9层 · 学生公寓' },
  { name: '9号学生公寓', x: 156, z: 460, w: 54, d: 34, h: 30, floors: 9, style: 'dorm', kind: 'dormU', signText: '9号学生公寓', open: 'west', key: true, desc: '9层 · 学生公寓，东北角 U 形楼' },
  { name: '4—6号实训楼前花园', x: -153, z: 545, w: 18, d: 150, h: 1, kind: 'garden', key: true, desc: '4—6号实训楼东侧前沿花园' },
  { name: '7—9号公寓前花园', x: 112, z: 525, w: 18, d: 175, h: 1, kind: 'garden', key: true, desc: '7—9号学生公寓前休息花园' },
  { name: '北门', x: 150, z: 430, w: 34, d: 10, h: 17, kind: 'gate', ry: Math.PI, key: true, desc: '北门 · 校园北侧出入口' },
  { name: '南门', x: -38, z: 1046, w: 34, d: 10, h: 17, kind: 'gate', key: true, desc: '南门 · 正对综合楼 / 大石头' },
  { name: '西门', x: -260, z: 656, w: 34, d: 10, h: 17, kind: 'gate', ry: -Math.PI / 2, desc: '西门 · 木燕路方向' }
]

// ---------------- 建筑数据：未来三期（在建/规划） ----------------
const futureRaw = [
  { name: '12#体育中心', x: -315, z: -315, w: 58, d: 58, h: 24, floors: 4, key: true, desc: '4层 · 24m · 未来三期规划' },
  { name: '体育场', x: -255, z: -247, w: 215, d: 138, h: 1, kind: 'track', key: true, desc: '未来三期规划 · 田径场/足球场' },
  { name: '13#培训中心', x: -65, z: -302, w: 98, d: 42, h: 39.75, floors: 9, key: true, desc: '9层 · 39.75m · 未来三期规划' },
  { name: '1#实训楼', x: -65, z: -218, w: 100, d: 42, h: 49.5, floors: 9, key: true, desc: '9层 · 49.5m · 未来三期规划' },
  { name: '16#学研中心', x: 20, z: -304, w: 38, d: 36, h: 59.4, floors: 13, key: true, desc: '13层 · 59.4m · 未来三期规划' },
  { name: '14#学研中心', x: 78, z: -304, w: 38, d: 36, h: 59.4, floors: 13, key: true, desc: '13层 · 59.4m · 未来三期规划' },
  { name: '15#硕博楼', x: 49, z: -215, w: 108, d: 38, h: 46.15, floors: 11, key: true, desc: '11层 · 46.15m · 未来三期规划' },
  { name: '11#展览中心', x: -252, z: -75, w: 82, d: 50, h: 15, floors: 2, key: true, desc: '2层 · 15m · 未来三期规划' },
  { name: '6#图书馆', x: -65, z: 0, w: 116, d: 104, h: 45, floors: 8, key: true, desc: '8层 · 45m · 未来三期规划' },
  { name: '10#行政办公楼', x: -260, z: 55, w: 86, d: 45, h: 18.75, floors: 3, key: true, desc: '3层 · 18.75m · 未来三期规划' },
  { name: '9#艺术楼', x: -292, z: 170, w: 78, d: 92, h: 24, floors: 4, key: true, desc: '4层 · 24m · 未来三期规划' },
  { name: '8#校友之家', x: -172, z: 283, w: 86, d: 44, h: 6.5, floors: 1, desc: '1层 · 6.5m · 未来三期规划' },
  { name: '2#教学楼', x: 48, z: -59, w: 66, d: 36, h: 24, floors: 5, key: true, desc: '5层 · 24m · 未来三期规划' },
  { name: '3#教学楼', x: 48, z: 43, w: 66, d: 36, h: 24, floors: 5, desc: '5层 · 24m · 未来三期规划' },
  { name: '4#教学楼', x: 48, z: 145, w: 66, d: 36, h: 24, floors: 5, desc: '5层 · 24m · 未来三期规划' },
  { name: '5#教学楼', x: 48, z: 247, w: 66, d: 36, h: 24, floors: 5, desc: '5层 · 24m · 未来三期规划' },
  { name: '1号宿舍楼', x: 160, z: 250, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '2号宿舍楼', x: 160, z: 196, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '3号宿舍楼', x: 160, z: 142, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '4号宿舍楼', x: 274, z: 247, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '5号宿舍楼', x: 274, z: 180, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '6号宿舍楼', x: 274, z: 114, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '7号宿舍楼', x: 206, z: 62, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '8号宿舍楼', x: 206, z: 10, w: 54, d: 36, h: 28, floors: 8, desc: '未来三期生活组团（规划）' },
  { name: '餐厅', x: 146, z: 78, w: 52, d: 30, h: 12, floors: 2, key: true, desc: '未来三期生活组团（规划）' },
  { name: '生活组团', x: 208, z: 130, w: 160, d: 292, h: 28, floors: 8, kind: 'area', key: true, desc: '未来三期生活组团（规划）' },
  { name: '南门', x: -70, z: 338, w: 34, d: 10, h: 18, kind: 'gate', key: true, desc: '未来三期南侧出入口（规划）' },
  { name: '西门', x: -352, z: -18, w: 34, d: 10, h: 18, kind: 'gate', ry: -Math.PI / 2, desc: '未来三期西门（规划）' },
  { name: '北门', x: 38, z: -338, w: 34, d: 10, h: 18, kind: 'gate', ry: Math.PI, key: true, desc: '未来三期北门（规划）' }
]
const futureData = futureRaw.map(b => ({ ...b, period: 'future', name: `三期·${b.name}`, desc: `${b.desc} · 未来三期工程正在建设中，可能与实物存在不符` }))
for (const b of existingData) b.period = 'existing'
const allData = [...existingData, ...futureData]

// 生成一期/二期建筑
const craneSpots = [[-180, -150], [190, -260], [80, 160]]
for (const [cx, cz] of craneSpots) buildCrane(cx, cz)
for (const b of existingData) {
  if (b.kind === 'mainTeaching') buildMainTeaching(b)
  else if (b.kind === 'dormU') buildDormU(b)
  else if (b.kind === 'dome') buildDome(b)
  else if (b.kind === 'gate') buildGate(b)
  else if (b.kind === 'lockers') buildLockers(b)
  else if (b.kind === 'library') buildLibrary(b)
  else if (b.kind === 'stone') buildStone(b)
  else if (b.kind === 'trainingC') buildTrainingC(b)
  else if (b.kind === 'parking') buildParking(b)
  else if (b.kind === 'garden') buildGarden(b)
  else if (b.kind === 'track' || b.kind === 'area') { /* 专用地面/空白区域 */ }
  else buildExistingBlock(b)
}
// 生成未来三期（半透明蓝色示意）
for (const raw of futureRaw) {
  const b = { ...raw, period: 'future', name: `三期·${raw.name}` }
  if (b.kind === 'track' || b.kind === 'area') continue
  if (b.kind === 'gate') {
    ghostBox(b, b.x - 13, b.z, 4, 4, 14)
    ghostBox(b, b.x + 13, b.z, 4, 4, 14)
    ghostBox(b, b.x, b.z, 34, 5, 4, 13)
  } else {
    ghostBox(b, b.x, b.z, b.w, b.d, b.h)
  }
}
// 未来三期已有规划建筑之间的连桥
for (const z of [-8, 94, 196]) ghostBox({}, 48, z, 12, 30, 8, 0, scene)

// ---------------- 树木 ----------------
const existingFootprints = existingData.filter(b => !['track', 'area', 'gate', 'dome'].includes(b.kind))
function insideExisting(x, z, margin = 8) {
  for (const b of existingFootprints) {
    if (Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin) return true
  }
  if (Math.abs(x) < 107 && Math.abs(z - 605) < 70) return true
  if (Math.abs(z - 376) < 25) return true
  return false
}
function insideFuture(x, z, margin = 8) {
  for (const b of futureRaw) {
    if (['area', 'track', 'gate'].includes(b.kind)) continue
    if (Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin) return true
  }
  if (Math.abs(x + 255) < 112 && Math.abs(z + 247) < 74) return true
  return false
}
const treePositions = []
for (let i = 0; i < 380; i++) {
  const x = rr(-360, 360), z = rr(-333, 333)
  if (!insideFuture(x, z, 9)) treePositions.push([x, z, rr(.78, 1.25), 'future'])
}
for (let i = 0; i < 300; i++) {
  const x = rr(-228, 228), z = rr(445, 1030)
  if (!insideExisting(x, z, 8)) treePositions.push([x, z, rr(.8, 1.2), 'existing'])
}
// 道路边树
for (const s of [-1, 1]) {
  for (let t = -320; t <= 1000; t += 25) {
    if (Math.abs(t - 376) > 25) treePositions.push([s * 365, t, .85, 'existing'])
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

// ---------------- 标签与界面 ----------------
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
let activeView = 'all'

const pins = []
for (const b of allData.filter(b => b.key)) {
  const el = document.createElement('button')
  el.type = 'button'; el.className = `pin ${b.period === 'future' ? 'future' : ''}`; el.textContent = b.name
  el.addEventListener('click', () => flyTo(b))
  pinsRoot.appendChild(el)
  pins.push({ el, b })
}

function setActiveView(name) {
  activeView = name
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name))
}
const views = {
  all: { pos: [780, 700, 1760], target: [0, 10, 350] },
  existing: { pos: [500, 410, 1470], target: [0, 10, 740] },
  future: { pos: [560, 450, 880], target: [0, 10, -10] }
}
function aspectFactor() {
  const a = window.innerWidth / window.innerHeight
  return a < 1.15 ? Math.min(2.35, 1.12 / a) : 1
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
  focusMeta.textContent = b.desc || ''
  focusCard.hidden = false
  for (const x of listEl.querySelectorAll('button')) x.classList.toggle('active', x.textContent === b.name)
  for (const p of pins) p.el.classList.toggle('active', p.b.name === b.name)
}
function setView(name) {
  const v = views[name] || views.all
  flight = null
  controls.enabled = true
  const target = new THREE.Vector3(...v.target)
  const pos = new THREE.Vector3(...v.pos)
  const dir = pos.clone().sub(target)
  camera.position.copy(target).add(dir.multiplyScalar(aspectFactor()))
  controls.target.copy(target)
  setActiveView(name)
  hideFocus()
  controls.update()
}
function flyTo(b) {
  const isArea = b.kind === 'area'
  const h = isArea ? 0 : b.h
  const center = new THREE.Vector3(b.x, isArea ? 5 : h * .36, b.z)
  const span = Math.max(b.w || 0, b.d || 0, h || 0, 1)
  const distance = Math.max(30, span * (b.kind === 'track' ? 1.25 : 1.7) + 14)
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
function matches(b, q) {
  return !q || b.name.toLowerCase().includes(q.toLowerCase()) || (b.desc || '').toLowerCase().includes(q.toLowerCase())
}
function makeButton(b, totalFuture) {
  const btn = document.createElement('button')
  btn.type = 'button'; btn.textContent = b.name; btn.title = `飞近查看：${b.name}`
  if (b.period === 'future') btn.classList.add('future')
  btn.classList.toggle('active', b.name === currentName)
  btn.addEventListener('click', () => flyTo(b))
  return btn
}
function renderList() {
  const q = searchEl.value.trim()
  const sections = [
    { title: '一期二期 · 已建成', period: 'existing', items: existingData },
    { title: '未来三期 · 在建（示意）', period: 'future', items: futureData }
  ]
  const nodes = []
  let total = 0
  for (const sec of sections) {
    const items = sec.items.filter(b => matches(b, q))
    if (!items.length) continue
    total += items.length
    const head = document.createElement('div')
    head.className = `list-section ${sec.period === 'future' ? 'future' : ''}`
    head.textContent = sec.title
    nodes.push(head)
    for (const b of items) nodes.push(makeButton(b, false))
  }
  listEl.replaceChildren(...nodes)
  countEl.textContent = `${total} 个`
}
renderList()
searchEl.addEventListener('input', renderList)

document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => setView(btn.dataset.view)))
document.querySelector('#lockerLink')?.addEventListener('click', () => {
  const b = allData.find(x => x.name === '6#实训楼快递柜')
  if (b) flyTo(b)
})
document.querySelector('#focusBack').addEventListener('click', () => setView(activeView))
document.querySelector('#resetView').addEventListener('click', () => setView('existing'))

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

// ---------------- 实景照片集 ----------------
const photos = [
  { id: '1teaching', src: './assets/photo-1teaching.jpg', title: '1号教学楼', sub: '北京城市学院官方公开照片（2026 考点资料）' },
  { id: '1teaching-day', src: './assets/photo-1teaching-day.jpg', title: '1号教学楼 / 潮白讲堂（日景）', sub: '你提供的照片 · 白竖向窗、一号教学楼竖牌、红色门厅框架' },
  { id: '1teaching-night', src: './assets/photo-1teaching-night.jpg', title: '1号教学楼 / 潮白讲堂（操场夜景）', sub: '你提供的照片 · 白色潮白门厅与宽台阶' },
  { id: 'zonghe-night', src: './assets/photo-zonghe-night.jpg', title: '综合楼（夜景）', sub: '你提供的照片 · 10层白色综合楼，楼前大石头' },
  { id: 'westgate', src: './assets/photo-westgate.jpg', title: '学校西门', sub: '你提供的照片 · 奶白门房、红砖校名灯箱与雨棚' },
  { id: 'chaobai', src: './assets/photo-chaobai.jpg', title: '潮白讲堂入口', sub: '学校公开照片 · 台阶、玻璃门、花坛与 BCU 标识' },
  { id: '4dorm', src: './assets/photo-4dorm.jpg', title: '4号学生公寓', sub: '2019年公开校园视频截图 · 红色砖墙与竖向楼号' },
  { id: '9dorm', src: './assets/photo-9dorm.jpg', title: '9号学生公寓', sub: '学校公开照片 · U 形公寓与白色竖向楼号' },
  { id: 'dormgroup', src: './assets/photo-dormgroup.jpg', title: '7号学生公寓 / 学生公寓群', sub: '2019 年公开校园视频截图 · U 形公寓与运动场' },
  { id: 'track', src: './assets/photo-track.jpg', title: '运动场', sub: '2019 年公开校园视频截图' },
  { id: 'training-a', src: './assets/photo-training-a.jpg', title: '实训楼（红砖玻璃立面）', sub: '学校公开照片' },
  { id: 'library', src: './assets/photo-library.jpg', title: '图书馆（红砖立面）', sub: '学校公开照片 · 红砖楼与中庭' },
  { id: 'campus-a', src: './assets/photo-campus-a.jpg', title: '校园建筑', sub: '学校公开照片' },
  { id: 'campus-b', src: './assets/photo-campus-b.jpg', title: '校园建筑', sub: '学校公开照片' },
  { id: 'campus-c', src: './assets/photo-campus-c.jpg', title: '校园楼群', sub: '学校公开照片' },
  { id: 'class-a', src: './assets/photo-class-a.jpg', title: '教室', sub: '学校公开照片' },
  { id: 'lobby', src: './assets/photo-lobby.jpg', title: '楼内大厅', sub: '学校公开照片' },
  { id: 'class-b', src: './assets/photo-class-b.jpg', title: '教室 / 实训空间', sub: '学校公开照片' }
]
const galleryModal = document.querySelector('#galleryModal')
const galleryGrid = document.querySelector('#galleryGrid')
const photoViewer = document.querySelector('#photoViewer')
const viewerImg = document.querySelector('#viewerImg')
const viewerTitle = document.querySelector('#viewerTitle')
const viewerSub = document.querySelector('#viewerSub')
function openPhoto(id) {
  const p = photos.find(x => x.id === id)
  if (!p) return
  viewerImg.src = p.src; viewerImg.alt = p.title
  viewerTitle.textContent = p.title; viewerSub.textContent = p.sub
  photoViewer.hidden = false
}
function openGallery() { galleryModal.hidden = false }
function closeGallery() { galleryModal.hidden = true }
for (const p of photos) {
  const fig = document.createElement('button')
  fig.type = 'button'; fig.innerHTML = `<img src="${p.src}" alt="${p.title}"><span>${p.title} · ${p.sub}</span>`
  fig.addEventListener('click', () => openPhoto(p.id))
  galleryGrid.appendChild(fig)
}
document.querySelector('#galleryBtn').addEventListener('click', openGallery)
document.querySelector('#closeGallery').addEventListener('click', closeGallery)
galleryModal.addEventListener('click', e => { if (e.target === galleryModal) closeGallery() })
document.querySelector('#closeViewer').addEventListener('click', () => photoViewer.hidden = true)
photoViewer.addEventListener('click', e => { if (e.target === photoViewer) photoViewer.hidden = true })
window.addEventListener('keydown', e => { if (e.key === 'Escape') { galleryModal.hidden = true; photoViewer.hidden = true } })

function updateLabels() {
  const w = window.innerWidth, h = window.innerHeight
  const v = new THREE.Vector3()
  const used = []
  for (const p of pins) {
    const y = p.b.kind === 'area' ? 12 : Math.max((p.b.h || 0) * .55, 2)
    v.set(p.b.x, y, p.b.z).project(camera)
    let visible = v.z < 1 && v.z > -1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.08 && v.y < 1.08
    let left = 0, top = 0, box = null
    if (visible) {
      left = (v.x * .5 + .5) * w
      top = (-v.y * .5 + .5) * h
      const width = Math.max(58, p.b.name.length * 10 + 22)
      box = [left - width / 2, top - 25, left + width / 2, top]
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
setView('existing')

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
