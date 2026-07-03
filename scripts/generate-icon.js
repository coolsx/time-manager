const fs = require('fs')
const zlib = require('zlib')

const size = 256
const pixels = Buffer.alloc(size * size * 4)
const cx = size / 2, cy = size / 2
const half = size / 2 - Math.max(1, Math.round(size * 0.03))
const cornerR = Math.round(size * 0.22)

const outerR = size * 0.29, innerR = size * 0.12
const star = []
for (let i = 0; i < 5; i++) {
  const oa = -Math.PI / 2 + i * 2 * Math.PI / 5
  const ia = oa + Math.PI / 5
  star.push([cx + outerR * Math.cos(oa), cy + outerR * Math.sin(oa)])
  star.push([cx + innerR * Math.cos(ia), cy + innerR * Math.sin(ia)])
}

function inStar(px, py) {
  let inside = false
  for (let i = 0, j = star.length - 1; i < star.length; j = i++) {
    const [xi, yi] = star[i], [xj, yj] = star[j]
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function rectDist(px, py) {
  const dx = Math.abs(px - cx), dy = Math.abs(py - cy)
  if (dx <= half - cornerR && dy <= half) return -(half - dy)
  if (dy <= half - cornerR && dx <= half) return -(half - dx)
  if (dx > half - cornerR && dy > half - cornerR)
    return Math.sqrt((dx - half + cornerR) ** 2 + (dy - half + cornerR) ** 2) - cornerR
  return Math.max(dx - half, dy - half)
}

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const idx = (y * size + x) * 4
    const d = rectDist(x, y)
    if (d < 1) {
      const a = d < 0 ? 255 : Math.round(255 * (1 - d))
      if (inStar(x, y)) { pixels[idx] = 255; pixels[idx + 1] = 255; pixels[idx + 2] = 255 }
      else { pixels[idx] = 0x06; pixels[idx + 1] = 0xB6; pixels[idx + 2] = 0xA4 }
      pixels[idx + 3] = a
    }
  }
}

function crc32(buf) {
  let c = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0)
  }
  return (c ^ 0xFFFFFFFF) >>> 0
}

function chunk(type, data) {
  const t = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(size, 0)
ihdr.writeUInt32BE(size, 4)
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0

const raw = Buffer.alloc(size * (1 + size * 4))
for (let y = 0; y < size; y++) {
  const off = y * (1 + size * 4)
  raw[off] = 0
  pixels.copy(raw, off + 1, y * size * 4, (y + 1) * size * 4)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])

fs.mkdirSync('public', { recursive: true })
fs.writeFileSync('public/icon.png', png)
console.log('icon generated: public/icon.png (' + png.length + ' bytes)')
