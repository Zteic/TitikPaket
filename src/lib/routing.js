import { distanceMeters } from './geo'

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving'
const ROUTE_CACHE_KEY = 'kurirpin.route.cache.v1'
const ROUTE_CACHE_LIMIT = 6

function routeCacheKey(to) {
  return `${Number(to.lat).toFixed(5)},${Number(to.lng).toFixed(5)}`
}

function readRouteCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ROUTE_CACHE_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeRouteCache(cache) {
  try {
    localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(cache))
  } catch {
    /* penyimpanan penuh atau diblokir browser */
  }
}

export function cacheDrivingRoute(from, to, route) {
  if (!from || !to || !route?.geometry?.length) return
  const cache = readRouteCache()
  cache[routeCacheKey(to)] = {
    from: { lat: from.lat, lng: from.lng },
    savedAt: Date.now(),
    route,
  }
  const keys = Object.keys(cache)
    .sort((a, b) => (cache[b]?.savedAt || 0) - (cache[a]?.savedAt || 0))
    .slice(0, ROUTE_CACHE_LIMIT)
  const trimmed = {}
  keys.forEach((key) => {
    trimmed[key] = cache[key]
  })
  writeRouteCache(trimmed)
}

export function getCachedDrivingRoute(from, to) {
  if (!from || !to) return null
  const entry = readRouteCache()[routeCacheKey(to)]
  if (!entry?.route?.geometry?.length || !entry.from) return null
  const startGap = distanceMeters(from, entry.from)
  if (!Number.isFinite(startGap) || startGap > 1200) return null
  return entry.route
}

export function buildOfflineRoute(from, to) {
  if (!from || !to) return null
  const distance = distanceMeters(from, to)
  if (!Number.isFinite(distance)) return null
  return {
    distance,
    duration: distance / 8.33,
    geometry: [
      { lat: from.lat, lng: from.lng },
      { lat: to.lat, lng: to.lng },
    ],
    steps: [],
    destination: to,
  }
}

const MODIFIERS = {
  'sharp left': 'tajam ke kiri',
  left: 'kiri',
  'slight left': 'agak ke kiri',
  straight: 'lurus',
  'slight right': 'agak ke kanan',
  right: 'kanan',
  'sharp right': 'tajam ke kanan',
  uturn: 'putar balik',
}

function modifierText(modifier, fallback = '') {
  return MODIFIERS[modifier] || fallback
}

function roadText(road) {
  return road ? ` ke ${road}` : ''
}

export function instructionText(step) {
  if (!step) return 'Tiba di tujuan'
  const road = roadText(step.road)
  const direction = modifierText(step.modifier)

  switch (step.type) {
    case 'depart':
      return step.road ? `Berangkat ke ${step.road}` : 'Mulai perjalanan'
    case 'arrive':
      return step.road ? `Tiba di ${step.road}` : 'Tiba di tujuan'
    case 'roundabout':
    case 'rotary':
      return `Masuk bundaran, ambil jalan keluar ke-${step.exit || 1}${road}`
    case 'exit roundabout':
    case 'exit rotary':
      return `Keluar bundaran${road}`
    case 'merge':
      return `Gabung${direction ? ` ${direction}` : ''}${road}`
    case 'on ramp':
      return `Masuk jalan${direction ? ` ${direction}` : ''}${road}`
    case 'off ramp':
      return `Ambil jalur keluar${direction ? ` ${direction}` : ''}${road}`
    case 'fork':
      return `Ambil cabang${direction ? ` ${direction}` : ''}${road}`
    case 'end of road':
      return `Di ujung jalan, belok ${direction || 'sesuai petunjuk'}${road}`
    case 'continue':
    case 'new name':
      return `Lanjut${road}`
    case 'turn':
      if (step.modifier === 'uturn') return `Putar balik${road}`
      return `Belok ${direction || 'sesuai petunjuk'}${road}`
    case 'notification':
      return `Lanjut${road}`
    default:
      return `Ikuti rute${road}`
  }
}

export function maneuverIcon(step) {
  if (!step) return 'flag'
  if (step.type === 'arrive') return 'flag'
  if (step.type === 'depart') return 'straight'
  if (step.type === 'roundabout' || step.type === 'rotary') return 'refresh'
  if (step.modifier === 'uturn') return 'uturn'
  if (step.modifier?.includes('left')) return 'turnLeft'
  if (step.modifier?.includes('right')) return 'turnRight'
  if (step.modifier === 'straight') return 'straight'
  return 'straight'
}

function parseSteps(legs) {
  const steps = []
  legs.forEach((leg) => {
    const rawSteps = leg.steps || []
    rawSteps.forEach((raw) => {
      const maneuver = raw.maneuver || {}
      const location = maneuver.location || []
      steps.push({
        type: maneuver.type || 'continue',
        modifier: maneuver.modifier || '',
        exit: maneuver.exit || null,
        road: raw.name || raw.ref || '',
        distance: Number(raw.distance) || 0,
        duration: Number(raw.duration) || 0,
        lat: Number(location[1]),
        lng: Number(location[0]),
      })
    })
  })
  return steps
}

export async function fetchDrivingRoute(from, to, { signal } = {}) {
  if (!from || !to) throw new Error('Titik awal dan tujuan belum lengkap.')
  const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`
  const url = `${OSRM_BASE}/${coordinates}?overview=full&geometries=geojson&steps=true&alternatives=false&annotations=false`

  let response
  try {
    response = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    const networkError = new Error(
      'Tidak dapat menghubungi layanan rute. Periksa internet Anda.',
    )
    networkError.network = true
    throw networkError
  }

  if (!response.ok) {
    throw new Error(`Layanan rute gagal (${response.status}). Coba lagi.`)
  }

  const data = await response.json()
  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error('Rute jalan tidak ditemukan untuk tujuan ini.')
  }

  const route = data.routes[0]
  const geometry = (route.geometry?.coordinates || [])
    .map(([lng, lat]) => ({ lat, lng }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng))

  if (geometry.length < 2) {
    throw new Error('Geometri rute tidak valid.')
  }

  const result = {
    distance: Number(route.distance) || 0,
    duration: Number(route.duration) || 0,
    geometry,
    steps: parseSteps(route.legs || []),
    destination: to,
  }
  cacheDrivingRoute(from, to, result)
  return result
}

export function nextInstruction(route, offsetMeters = 0) {
  const steps = route?.steps || []
  if (!steps.length) return null

  let traveled = 0
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index]
    const end = traveled + step.distance
    if (offsetMeters < end || index === steps.length - 1) {
      const next = steps[index + 1] || null
      const distance = next
        ? Math.max(0, end - offsetMeters)
        : Math.max(0, (route.distance || end) - offsetMeters)
      return {
        index: index + 1,
        step: next,
        current: step,
        distance,
      }
    }
    traveled = end
  }

  return {
    index: steps.length,
    step: null,
    current: steps[steps.length - 1],
    distance: 0,
  }
}
