const EARTH_RADIUS = 6371000

function toRad(deg) {
  return (deg * Math.PI) / 180
}

export function distanceMeters(a, b) {
  if (!a || !b) return Infinity
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '-'
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return `${km.toFixed(km >= 100 ? 0 : 1).replace('.', ',')} km`
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '-'
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return '<1 mnt'
  if (minutes < 60) return `${minutes} mnt`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} jam ${rest} mnt` : `${hours} jam`
}

export function routeProgress(geometry, point) {
  if (!point || !Array.isArray(geometry) || geometry.length < 2) return null

  const cosLat = Math.cos(toRad(point.lat))
  const xOf = (value) => value.lng * 111320 * cosLat
  const yOf = (value) => value.lat * 110540
  const px = xOf(point)
  const py = yOf(point)

  let traveled = 0
  let best = null

  for (let index = 0; index < geometry.length - 1; index += 1) {
    const start = geometry[index]
    const end = geometry[index + 1]
    const ax = xOf(start)
    const ay = yOf(start)
    const bx = xOf(end)
    const by = yOf(end)
    const dx = bx - ax
    const dy = by - ay
    const lengthSquared = dx * dx + dy * dy
    const length = Math.sqrt(lengthSquared)
    let t = lengthSquared
      ? ((px - ax) * dx + (py - ay) * dy) / lengthSquared
      : 0
    t = Math.max(0, Math.min(1, t))
    const qx = ax + t * dx
    const qy = ay + t * dy
    const distance = Math.hypot(px - qx, py - qy)

    if (!best || distance < best.distanceFromRoute) {
      best = {
        distanceFromRoute: distance,
        offsetMeters: traveled + t * length,
      }
    }
    traveled += length
  }

  if (!best) return null

  return {
    offsetMeters: best.offsetMeters,
    remainingMeters: Math.max(0, traveled - best.offsetMeters),
    distanceFromRoute: best.distanceFromRoute,
    totalMeters: traveled,
  }
}

export function routeDistance(geometry) {
  if (!Array.isArray(geometry) || geometry.length < 2) return 0
  let total = 0
  for (let index = 0; index < geometry.length - 1; index += 1) {
    total += distanceMeters(geometry[index], geometry[index + 1])
  }
  return total
}

export function isActiveDelivery(pkg) {
  return pkg.status === 'pending' || pkg.status === 'delivering'
}

function hasDeliveryOrder(pkg) {
  return Number.isFinite(pkg.deliveryOrder) && pkg.deliveryOrder > 0
}

function compareDeliveryOrder(a, b) {
  return a.deliveryOrder - b.deliveryOrder || a.createdAt - b.createdAt
}

function orderGroup(list, origin, startCursor) {
  const prioritized = list.filter(hasDeliveryOrder).sort(compareDeliveryOrder)
  const remaining = list.filter((pkg) => !hasDeliveryOrder(pkg))

  if (!origin) {
    return {
      ordered: [
        ...prioritized,
        ...remaining.sort((a, b) => a.createdAt - b.createdAt),
      ],
      cursor: startCursor,
    }
  }

  const ordered = [...prioritized]
  let cursor = prioritized.length ? prioritized[prioritized.length - 1] : startCursor
  const pool = [...remaining]

  while (pool.length) {
    let bestIndex = 0
    let bestDistance = Infinity
    for (let index = 0; index < pool.length; index += 1) {
      const distance = distanceMeters(cursor, pool[index])
      if (distance < bestDistance) {
        bestDistance = distance
        bestIndex = index
      }
    }
    const [next] = pool.splice(bestIndex, 1)
    ordered.push(next)
    cursor = next
  }

  return { ordered, cursor }
}

export function orderDeliveries(packages, origin) {
  const groups = new Map()
  packages.filter(isActiveDelivery).forEach((pkg) => {
    const key = String(pkg.deliveryDate || '')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(pkg)
  })

  const ordered = []
  let cursor = origin
  const dates = [...groups.keys()].sort()
  for (const date of dates) {
    const result = orderGroup(groups.get(date), origin, cursor)
    ordered.push(...result.ordered)
    cursor = result.cursor
  }
  return ordered
}

export function buildRoute(packages, origin) {
  if (!origin) return { origin: null, stops: [], totalMeters: 0 }

  const ordered = orderDeliveries(packages, origin)
  let cursor = origin
  let totalMeters = 0

  const stops = ordered.map((pkg) => {
    const distanceFromPrev = distanceMeters(cursor, pkg)
    totalMeters += distanceFromPrev
    const stop = {
      pkg,
      distanceFromPrev,
      cumulativeMeters: totalMeters,
    }
    cursor = pkg
    return stop
  })

  return { origin, stops, totalMeters }
}

export function googleMapsNavigateUrl(target) {
  if (!target) return ''
  return `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}&travelmode=driving`
}

export function googleMapsPinUrl(target) {
  if (!target) return ''
  return `https://www.google.com/maps/search/?api=1&query=${target.lat},${target.lng}`
}

export function googleMapsRouteUrl(origin, orderedStops) {
  if (!origin || !orderedStops.length) return ''
  // Google Maps accepts the origin plus at most 10 stops. Cap the list
  // first, otherwise a long route would jump straight to the final stop
  // and silently skip every stop after the ninth waypoint.
  const capped = orderedStops.slice(0, 10)
  const dest = capped[capped.length - 1].pkg
  const waypoints = capped
    .slice(0, -1)
    .map((stop) => `${stop.pkg.lat},${stop.pkg.lng}`)
  const params = [
    'api=1',
    `origin=${origin.lat},${origin.lng}`,
    `destination=${dest.lat},${dest.lng}`,
    'travelmode=driving',
  ]
  if (waypoints.length) params.push(`waypoints=${waypoints.join('|')}`)
  return `https://www.google.com/maps/dir/?${params.join('&')}`
}
