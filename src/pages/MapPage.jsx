import { useEffect, useMemo, useRef, useState } from 'react'
import MapView from '../components/MapView'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { DEFAULT_CENTER } from '../lib/constants'
import { isActiveDelivery, orderDeliveries } from '../lib/geo'
import { filterPinsByMode, isTodayDelivery } from '../lib/pinFilter'
import { visiblePinsWithTarget } from '../lib/uxSafety'
import { todayKey } from '../lib/schedule'
import { PIN_MODE_LABELS } from '../lib/uxRilis3'

export default function MapPage({
  focus,
  focusTarget,
  movingId,
  selectedId,
  pickingRecipient,
  pickingStartPoint,
  draftPoint,
  crosshair,
  onMapClick,
  onDraftMove,
  onCrosshairMove,
  onConfirmDraft,
  onCancelDraft,
  onStartCrosshair,
  onOpenDetail,
  onOpenRecipientDetail,
  onCancelMove,
  onCancelPickRecipient,
}) {
  const { packages, recipients, myPos, settings, locating, locate } = usePackages()
  const { notify } = useToast()
  const mapRef = useRef(null)
  const [localFocus, setLocalFocus] = useState(null)
  // Setiap membuka Peta, pin pengiriman hari ini yang diutamakan aktif.
  // Pilihan lain hanya berlaku selama berada di tab Peta.
  const [pinFilter, setPinFilter] = useState('today')
  // Pin target dari simpan pin / Lihat di peta selalu tampil sampai
  // kurir mengganti mode pin sendiri. Membuka Peta berikutnya kembali
  // ke default hari ini karena komponen ini dibuat ulang.
  const [dismissedTargetTs, setDismissedTargetTs] = useState(null)
  const [gpsError, setGpsError] = useState('')
  // Label sesaat mode pin: muncul saat mode diketuk atau diganti,
  // lalu hilang sendiri. Kontrol tetap ikon saja tanpa angka dan
  // tanpa label permanen.
  const [pinModeLabel, setPinModeLabel] = useState('')
  const pinLabelTimer = useRef(null)
  useEffect(
    () => () => {
      if (pinLabelTimer.current) clearTimeout(pinLabelTimer.current)
    },
    [],
  )
  const forcedTarget =
    focusTarget?.pinId && focusTarget.ts !== dismissedTargetTs
      ? focusTarget
      : null
  const today = todayKey()

  const orderMaps = useMemo(() => {
    const origin = settings.startPoint || myPos || null
    const activeToday = packages.filter(
      (pkg) => pkg.deliveryDate === today && isActiveDelivery(pkg),
    )
    const ordered = orderDeliveries(activeToday, origin)
    const byPackage = new Map(ordered.map((pkg, index) => [pkg.id, index + 1]))
    const byRecipient = new Map()
    ordered.forEach((pkg, index) => {
      if (pkg.recipientId && !byRecipient.has(pkg.recipientId)) {
        byRecipient.set(pkg.recipientId, index + 1)
      }
    })
    return { byPackage, byRecipient }
  }, [packages, settings.startPoint, myPos, today])

  const pins = useMemo(() => {
    const recipientIds = new Set(recipients.map((recipient) => recipient.id))
    const linkedByRecipient = new Map()
    packages.forEach((pkg) => {
      if (!pkg.recipientId || !recipientIds.has(pkg.recipientId)) return
      if (!linkedByRecipient.has(pkg.recipientId)) {
        linkedByRecipient.set(pkg.recipientId, [])
      }
      linkedByRecipient.get(pkg.recipientId).push(pkg)
    })

    const recipientPins = recipients
      .filter((recipient) => {
        if (!recipient.archivedAt) return true
        const linked = linkedByRecipient.get(recipient.id) || []
        return linked.some(
          (pkg) => pkg.deliveryDate >= today && isActiveDelivery(pkg),
        )
      })
      .map((recipient) => {
      const linked = linkedByRecipient.get(recipient.id) || []
      const activeToday = linked
        .filter(
          (pkg) => pkg.deliveryDate === today && isActiveDelivery(pkg),
        )
        .sort(
          (a, b) =>
            (a.deliveryOrder || Number.MAX_SAFE_INTEGER) -
              (b.deliveryOrder || Number.MAX_SAFE_INTEGER) ||
            a.createdAt - b.createdAt,
        )
      const activeFuture = linked
        .filter(
          (pkg) => pkg.deliveryDate > today && isActiveDelivery(pkg),
        )
        .sort(
          (a, b) =>
            a.deliveryDate.localeCompare(b.deliveryDate) ||
            (a.deliveryOrder || Number.MAX_SAFE_INTEGER) -
              (b.deliveryOrder || Number.MAX_SAFE_INTEGER) ||
            a.createdAt - b.createdAt,
        )
      const todayAny = linked
        .filter((pkg) => pkg.deliveryDate === today)
        .sort((a, b) => b.updatedAt - a.updatedAt)
      const latest = [...linked].sort(
        (a, b) =>
          b.deliveryDate.localeCompare(a.deliveryDate) ||
          b.updatedAt - a.updatedAt,
      )[0]
      const upcomingPkg = activeToday[0] || activeFuture[0] || null
      const allPkg = activeToday[0] || todayAny[0] || upcomingPkg || latest || null
      const order = activeToday[0]
        ? orderMaps.byRecipient.get(recipient.id) || null
        : null

      return {
        id: recipient.id,
        kind: 'recipient',
        lat: recipient.lat,
        lng: recipient.lng,
        upcoming: Boolean(upcomingPkg),
        todayActive: activeToday.length > 0,
        statusAll: allPkg?.status || 'saved',
        statusToday: activeToday[0]?.status || 'saved',
        statusUpcoming: upcomingPkg?.status || 'saved',
        orderAll: order,
        orderUpcoming: order,
      }
      })

    const legacyPins = packages
      .filter(
        (pkg) => !pkg.recipientId || !recipientIds.has(pkg.recipientId),
      )
      .map((pkg) => {
        const upcoming =
          isActiveDelivery(pkg) && pkg.deliveryDate >= today
        const todayActive = isTodayDelivery(pkg, today)
        const order = orderMaps.byPackage.get(pkg.id) || null
        return {
          id: pkg.id,
          kind: 'package',
          lat: pkg.lat,
          lng: pkg.lng,
          upcoming,
          todayActive,
          statusAll: pkg.status,
          statusToday: pkg.status,
          statusUpcoming: pkg.status,
          orderAll: order,
          orderUpcoming: order,
        }
      })

    return [...recipientPins, ...legacyPins]
  }, [packages, recipients, today, orderMaps])

  const visiblePins = useMemo(
    () =>
      visiblePinsWithTarget(
        pins,
        filterPinsByMode(pins, pinFilter),
        forcedTarget?.pinId,
      ).map((pin) => ({
        ...pin,
        status: pinFilter === 'today' ? pin.statusToday : pin.statusAll,
        orderNumber: pin.orderAll,
      })),
    [pins, pinFilter, forcedTarget],
  )

  const targetWasHidden =
    forcedTarget &&
    !filterPinsByMode(pins, pinFilter).some(
      (pin) => pin.id === forcedTarget.pinId,
    ) &&
    pins.some((pin) => pin.id === forcedTarget.pinId)

  const choosePinFilter = (mode) => {
    setDismissedTargetTs(focusTarget?.ts ?? null)
    setPinFilter(mode)
    setPinModeLabel(PIN_MODE_LABELS[mode] || '')
    if (pinLabelTimer.current) clearTimeout(pinLabelTimer.current)
    pinLabelTimer.current = setTimeout(() => setPinModeLabel(''), 2200)
  }

  const orderNumbers = useMemo(
    () =>
      new Map(
        visiblePins
          .filter((pin) => pin.orderNumber)
          .map((pin) => [pin.id, pin.orderNumber]),
      ),
    [visiblePins],
  )

  const handleSelectPin = (id) => {
    const pin = pins.find((item) => item.id === id)
    if (!pin) return
    if (pin.kind === 'recipient') {
      onOpenRecipientDetail?.(pin.id, 'delivery')
      return
    }
    onOpenDetail(pin.id)
  }

  const effectiveFocus =
    localFocus && (!focus || localFocus.ts >= focus.ts) ? localFocus : focus

  const handleLocate = async () => {
    try {
      const point = await locate()
      setGpsError('')
      setLocalFocus({ ...point, zoom: 16, ts: Date.now() })
      notify('Lokasi Anda ditemukan.')
    } catch (error) {
      setGpsError(error.message || 'Lokasi tidak bisa diambil.')
      notify(error.message || 'Lokasi tidak bisa diambil.', 'error')
    }
  }

  const centerPoint = () => {
    const center = mapRef.current?.getCenter()
    return center ? { lat: center.lat, lng: center.lng } : myPos || DEFAULT_CENTER
  }

  const handleCrosshair = () => {
    onStartCrosshair(centerPoint())
  }

  return (
    <div className="page page--map">
      <MapView
        instanceRef={mapRef}
        packages={visiblePins}
        selectedId={selectedId}
        orderNumbers={orderNumbers}
        onSelect={handleSelectPin}
        onMapClick={onMapClick}
        onDraftMove={onDraftMove}
        onCrosshairMove={onCrosshairMove}
        draftPoint={draftPoint}
        crosshair={crosshair}
        myPos={myPos}
        focus={effectiveFocus}
      />

      {!movingId &&
      !pickingRecipient &&
      !pickingStartPoint &&
      !draftPoint &&
      !crosshair ? (
        <div className="map-filter" role="group" aria-label="Mode tampil pin peta">
          <button
            type="button"
            className={`map-filter-btn ${pinFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => choosePinFilter('all')}
            aria-pressed={pinFilter === 'all'}
            aria-label="Tampilkan semua pin"
            title="Tampilkan semua pin"
          >
            <Icon name="pin" size={18} />
          </button>
          <button
            type="button"
            className={`map-filter-btn ${pinFilter === 'today' ? 'is-active' : ''}`}
            onClick={() => choosePinFilter('today')}
            aria-pressed={pinFilter === 'today'}
            aria-label="Tampilkan pin yang diantar hari ini saja"
            title="Pin antar hari ini saja"
          >
            <Icon name="calendar" size={18} />
          </button>
          <button
            type="button"
            className={`map-filter-btn ${pinFilter === 'none' ? 'is-active' : ''}`}
            onClick={() => choosePinFilter('none')}
            aria-pressed={pinFilter === 'none'}
            aria-label="Hilangkan semua pin"
            title="Hilangkan semua pin"
          >
            <Icon name="eyeOff" size={18} />
          </button>
        </div>
      ) : null}

{pinModeLabel ? (
        <div className="map-mode-label" role="status">
          {pinModeLabel}
        </div>
      ) : null}

      {pinFilter === 'none' &&
      !movingId &&
      !pickingRecipient &&
      !pickingStartPoint &&
      !draftPoint ? (
        <div className="map-hint map-hint--hidden-pins" role="status">
          <Icon name="eyeOff" size={18} />
          <div>
            <strong>Pin penerima sedang disembunyikan</strong>
            <span>
              Data tidak hilang. Ketuk ikon kalender untuk pin antar hari
              ini, atau ikon pin untuk semua pin penerima.
            </span>
          </div>
        </div>
      ) : null}

{gpsError ? (
        <div className="map-gps-error save-warning" role="alert">
          <span>{gpsError}</span>
          <button type="button" className="link-btn" onClick={handleLocate}>
            Coba lagi
          </button>
          <button
            type="button"
            className="link-btn"
            onClick={() => setGpsError('')}
          >
            Tutup
          </button>
        </div>
      ) : null}

      {targetWasHidden && !movingId && !pickingRecipient && !draftPoint ? (
        <div className="map-target-label" role="status">
          <Icon name="pin" size={15} />
          <span>Pin {forcedTarget.name} ditampilkan</span>
        </div>
      ) : null}

      {movingId ? (
        <div className="map-banner">
          <Icon name="pin" size={17} />
          <span>Tap peta atau geser pin untuk memindahkan paket.</span>
          <button type="button" className="link-btn" onClick={onCancelMove}>
            Batal
          </button>
        </div>
      ) : null}

      {!movingId && pickingRecipient ? (
        <div className="map-banner">
          <Icon name="users" size={17} />
          <span>Tap peta atau gunakan tombol tengah untuk lokasi penerima.</span>
          <button type="button" className="link-btn" onClick={onCancelPickRecipient}>
            Batal
          </button>
        </div>
      ) : null}

      {!movingId && pickingStartPoint && !draftPoint ? (
        <div className="map-banner">
          <Icon name="target" size={17} />
          <span>
            Tap peta untuk titik awal {pickingStartPoint.label}, atau
            gunakan tombol tambah di tengah peta.
          </span>
        </div>
      ) : null}

      {visiblePins.length === 0 &&
      pinFilter !== 'none' &&
      !movingId &&
      !pickingRecipient &&
      !pickingStartPoint &&
      !draftPoint ? (
        <div className="map-hint">
          <Icon name="pin" size={18} />
          <div>
            <strong>
              {pinFilter === 'today' && pins.length > 0
                ? 'Tidak ada pengantaran hari ini'
                : 'Belum ada pin tersimpan'}
            </strong>
            <span>
              {pinFilter === 'today' && pins.length > 0
                ? 'Ketuk ikon pin di kiri atas untuk melihat semua pin tersimpan.'
                : 'Tap peta untuk menandai lokasi penerima pertama.'}
            </span>
          </div>
        </div>
      ) : null}

      {crosshair && draftPoint ? (
        <div className="crosshair-pin" aria-hidden="true">
          <span className="crosshair-pulse" />
          <Icon name="pin" size={38} filled />
        </div>
      ) : null}

      {draftPoint ? (
        <div className="placement-bar">
          <div className="placement-info">
            <span className="placement-label">
              {pickingStartPoint
                ? `Titik awal ${pickingStartPoint.label}: geser pin untuk koreksi`
                : pickingRecipient
                  ? 'Lokasi penerima: geser pin untuk koreksi'
                  : movingId
                    ? 'Pindah pin: geser pin untuk koreksi'
                    : crosshair
                      ? 'Geser peta, pin penerima baru di tengah'
                      : 'Pin penerima baru: geser pin untuk koreksi'}
            </span>
          </div>
          <div className="placement-actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={onCancelDraft}>
              Batal
            </button>
            <button type="button" className="btn btn--accent btn--sm" onClick={onConfirmDraft}>
              <Icon name="check" size={16} strokeWidth={2.4} />
              Gunakan lokasi
            </button>
          </div>
        </div>
      ) : null}

      {draftPoint ? null : (
        <div className="map-controls">
          <button
            type="button"
            className="map-fab map-fab--ghost"
            onClick={handleLocate}
            aria-label="Tampilkan lokasi saya"
            disabled={locating}
          >
            <Icon name="locate" size={21} />
          </button>
          <button
            type="button"
            className="map-fab map-fab--accent"
            onClick={handleCrosshair}
            aria-label="Tambah pin di tengah peta"
          >
            <Icon name="plus" size={26} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </div>
  )
}
