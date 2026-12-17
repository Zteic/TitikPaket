import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const publicDir = path.resolve('public')
await mkdir(publicDir, { recursive: true })

function svgIcon(scale = 1) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="104" fill="#0f172a"/>
  <circle cx="256" cy="256" r="196" fill="#f59e0b" opacity="0.1"/>
  <g transform="translate(256 268) scale(${scale}) translate(-256 -268)">
    <path d="M256 96c-79 0-143 63-143 141 0 107 143 221 143 221s143-114 143-221c0-78-64-141-143-141z" fill="#f59e0b" stroke="#f8fafc" stroke-width="14"/>
    <circle cx="256" cy="232" r="44" fill="#ffffff"/>
  </g>
</svg>`
}

const targets = [
  { file: 'pwa-192x192.png', size: 192, scale: 1 },
  { file: 'pwa-512x512.png', size: 512, scale: 1 },
  { file: 'maskable-512x512.png', size: 512, scale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.92 },
]

for (const target of targets) {
  const buffer = Buffer.from(svgIcon(target.scale))
  await sharp(buffer)
    .resize(target.size, target.size, { fit: 'contain', background: '#0f172a' })
    .png()
    .toFile(path.join(publicDir, target.file))
}

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#0f172a"/>
  <path d="M32 11c-10 0-18 8-18 18 0 13.5 18 27 18 27s18-13.5 18-27c0-10-8-18-18-18z" fill="#f59e0b"/>
  <circle cx="32" cy="28" r="6" fill="#ffffff"/>
</svg>`

await writeFile(path.join(publicDir, 'favicon.svg'), favicon, 'utf8')
console.log('Ikon PWA dibuat di public/.')
