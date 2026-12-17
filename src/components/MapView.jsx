import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { DEFAULT_CENTER, DEFAULT_ZOOM, STATUS } from '../lib/constants'

function pinHtml(status, selected, draft = false, orderNumber = null, offset = null) {
  const color = draft
    ? '#f59e0b'
    : status === 'saved'
      ? '#64748b'
      : STATUS[status]?.color || STATUS.pending.color
  const shift = offset
    ? `;--pin-x:${offset.x}px;--pin-y:${offset.y}px`
    : ''
  return `<div class="pin-hit"><div class="pin-marker${selected ? ' is-selected' : ''}${
    draft ? ' is-draft' : ''
  }" style="--pin-color:${color}${shift}">
    <svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true">
      <path d="M16 1C7.7 1 1 7.7 1 15.9 1 27.5 16 41 16 41s15-13.5 15-25.1C31 7.7 24.3 1 16 1z" fill="${color}" stroke="#ffffff" stroke-width="2"/>
    </svg>
    ${
      orderNumber
        ? `<span class="pin-number">${orderNumber}</span>`
        : '<span class="pin-dot"></span>'
    }
    ${draft ? '<span class="pin-pulse"></span>' : ''}
  </div></div>`
}

function makeIcon(status, selected, draft = false, orderNumber = null, offset = null) {
  return L.divIcon({
    className: 'pin-icon',
    html: pinHtml(status, selected, draft, orderNumber, offset),
    iconSize: [44, 52],
    iconAnchor: [22, 51],
  })
}

function pinOffsets(packages) {
  const groups = new Map()
  packages.forEach((pkg) => {
    const key = `${Number(pkg.lat).toFixed(5)},${Number(pkg.lng).toFixed(5)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(pkg)
  })

  const offsets = new Map()
  groups.forEach((list) => {
    if (list.length < 2) return
    const radius = Math.min(22, 9 + list.length * 2)
    list.forEach((pkg, index) => {
      const angle = (Math.PI * 2 * index) / list.length - Math.PI / 2
      offsets.set(pkg.id, {
        x: Math.round(Math.cos(angle) * radius),
        y: Math.round(Math.sin(angle) * radius),
      })
    })
  })
  return offsets
}

export default function MapView({
  packages,
  selectedId,
  orderNumbers,
  onSelect,
  onMapClick,
  onDraftMove,
  onCrosshairMove,
  draftPoint,
  crosshair,
  routeGeometry,
  follow,
  followZoom = 17,
  autoFit = true,
  reducedMotion = false,
  myPos,
  focus,
  instanceRef,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new Map())
  const meRef = useRef(null)
  const draftMarkerRef = useRef(null)
  const routeLineRef = useRef(null)
  const crosshairRef = useRef(crosshair)
  const followRef = useRef(follow)
  const callbacksRef = useRef({
    onSelect,
    onMapClick,
    onDraftMove,
    onCrosshairMove,
  })
  const longPressRef = useRef(0)
  const didFitRef = useRef(false)

  useEffect(() => {
    callbacksRef.current = {
      onSelect,
      onMapClick,
      onDraftMove,
      onCrosshairMove,
    }
  }, [onSelect, onMapClick, onDraftMove, onCrosshairMove])

  useEffect(() => {
    crosshairRef.current = crosshair
  }, [crosshair])

  useEffect(() => {
    followRef.current = follow
  }, [follow])

  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return undefined

    const map = L.map(container, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
      tapHold: true,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map)

    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map)

    map.on('click', (event) => {
      if (crosshairRef.current) return
      if (Date.now() - longPressRef.current < 700) return
      const handler = callbacksRef.current.onMapClick
      if (handler) handler({ lat: event.latlng.lat, lng: event.latlng.lng })
    })

    map.on('contextmenu', (event) => {
      if (crosshairRef.current) return
      longPressRef.current = Date.now()
      const handler = callbacksRef.current.onMapClick
      if (handler) handler({ lat: event.latlng.lat, lng: event.latlng.lng })
    })

    map.on('moveend', () => {
      if (!crosshairRef.current) return
      const center = map.getCenter()
      const handler = callbacksRef.current.onCrosshairMove
      if (handler) handler({ lat: center.lat, lng: center.lng })
    })

    const markerStore = markersRef.current

    mapRef.current = map
    if (instanceRef) instanceRef.current = map

    return () => {
      markerStore.clear()
      draftMarkerRef.current = null
      routeLineRef.current = null
      didFitRef.current = false
      map.remove()
      mapRef.current = null
      if (instanceRef) instanceRef.current = null
    }
  }, [instanceRef])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const markers = markersRef.current
    const alive = new Set(packages.map((pkg) => pkg.id))
    const offsets = pinOffsets(packages)

    markers.forEach((marker, id) => {
      if (!alive.has(id)) {
        marker.remove()
        markers.delete(id)
      }
    })

    packages.forEach((pkg) => {
      const icon = makeIcon(
        pkg.status,
        pkg.id === selectedId,
        false,
        orderNumbers?.get(pkg.id) || null,
        offsets.get(pkg.id) || null,
      )
      let marker = markers.get(pkg.id)
      if (!marker) {
        marker = L.marker([pkg.lat, pkg.lng], {
          icon,
          keyboard: false,
          riseOnHover: true,
          bubblingMouseEvents: false,
        })
        marker.on('click', () => {
          const handler = callbacksRef.current.onSelect
          if (handler) handler(pkg.id)
        })
        marker.addTo(map)
        markers.set(pkg.id, marker)
      } else {
        marker.setLatLng([pkg.lat, pkg.lng])
        marker.setIcon(icon)
      }
    })

    if (autoFit && !didFitRef.current && packages.length) {
      didFitRef.current = true
      const bounds = L.latLngBounds(packages.map((pkg) => [pkg.lat, pkg.lng]))
      if (myPos) bounds.extend([myPos.lat, myPos.lng])
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 })
    }
  }, [packages, selectedId, myPos, autoFit, orderNumbers])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!draftPoint || crosshair) {
      if (draftMarkerRef.current) {
        draftMarkerRef.current.remove()
        draftMarkerRef.current = null
      }
      return
    }

    if (!draftMarkerRef.current) {
      const marker = L.marker([draftPoint.lat, draftPoint.lng], {
        icon: makeIcon('pending', false, true),
        draggable: true,
        autoPan: true,
        keyboard: false,
        bubblingMouseEvents: false,
      })
      marker.on('drag', (event) => {
        const point = event.target.getLatLng()
        const handler = callbacksRef.current.onDraftMove
        if (handler) handler({ lat: point.lat, lng: point.lng })
      })
      marker.addTo(map)
      draftMarkerRef.current = marker
      return
    }

    const current = draftMarkerRef.current.getLatLng()
    if (
      Math.abs(current.lat - draftPoint.lat) > 1e-9 ||
      Math.abs(current.lng - draftPoint.lng) > 1e-9
    ) {
      draftMarkerRef.current.setLatLng([draftPoint.lat, draftPoint.lng])
    }
  }, [draftPoint, crosshair])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (routeLineRef.current) {
      routeLineRef.current.remove()
      routeLineRef.current = null
    }
    if (!routeGeometry || routeGeometry.length < 2) return

    const latlngs = routeGeometry.map((point) => [point.lat, point.lng])
    const group = L.layerGroup().addTo(map)
    L.polyline(latlngs, {
      color: '#ffffff',
      weight: 9,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(group)
    L.polyline(latlngs, {
      color: '#2563eb',
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(group)
    routeLineRef.current = group

    if (autoFit) {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 80], maxZoom: 17 })
    }
  }, [routeGeometry, autoFit])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (meRef.current) {
      meRef.current.remove()
      meRef.current = null
    }
    if (!myPos) return
    const group = L.layerGroup().addTo(map)
    meRef.current = group
    if (myPos.accuracy) {
      L.circle([myPos.lat, myPos.lng], {
        radius: Math.min(myPos.accuracy, 120),
        color: '#2563eb',
        weight: 1,
        fillColor: '#3b82f6',
        fillOpacity: 0.12,
      }).addTo(group)
    }
    L.circleMarker([myPos.lat, myPos.lng], {
      radius: 7,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    }).addTo(group)
  }, [myPos])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !myPos || !follow) return
    map.setView([myPos.lat, myPos.lng], followZoom, { animate: false })
  }, [myPos, follow, followZoom])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focus) return
    if (reducedMotion) {
      map.setView([focus.lat, focus.lng], focus.zoom || 17, { animate: false })
    } else {
      map.flyTo([focus.lat, focus.lng], focus.zoom || 17, { duration: 0.6 })
    }
  }, [focus, reducedMotion])

  return <div ref={containerRef} className="map-canvas" aria-label="Peta lokasi penerima dan paket" />
}
