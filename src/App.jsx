import { useEffect, useMemo, useRef, useState } from 'react'
import BottomNav from './components/BottomNav'
import DetailSheet from './components/DetailSheet'
import GuideSheet from './components/GuideSheet'
import LabelScanSheet from './components/LabelScanSheet'
import Icon from './components/Icon'
import PackageForm from './components/PackageForm'
import RecipientDetailSheet from './components/RecipientDetailSheet'
import RecipientForm from './components/RecipientForm'
import SettingsSheet from './components/SettingsSheet'
import ToastHost from './components/ToastHost'
import { usePackages } from './context/packagesContext'
import { useToast } from './context/toastContext'
import { STATUS } from './lib/constants'
import { recipientKey } from './lib/recipient'
import { aggregateRating } from './lib/rating'
import { removeProof, removeRecipientPhoto, saveRecipientPhotos } from './lib/proofs'
import { todayKey } from './lib/schedule'
import {
  backupMeta,
  guideSeen,
  markBackupReminded,
  markGuideSeen,
} from './lib/storage'
import DashboardPage from './pages/DashboardPage'
import MapPage from './pages/MapPage'
import NavigationPage from './pages/NavigationPage'
import PackagesPage from './pages/PackagesPage'
import RecipientsPage from './pages/RecipientsPage'
import RoutePage from './pages/RoutePage'

export default function App() {
  const {
    packages,
    recipients,
    myPos,
    migrationCount,
    restorePackage,
    updatePackage,
    removePackage,
    setStatus,
    addRecipient,
    addPackage,
    updateRecipient,
    removeRecipient,
    ensureTodayDeliveries,
    settings,
    setTheme,
  } = usePackages()
  const { notify } = useToast()

  const [tab, setTab] = useState('map')
  const [detailId, setDetailId] = useState(null)
  const [form, setForm] = useState(null)
  const [focus, setFocus] = useState(null)
  const [movingId, setMovingId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(
    () => !packages.length && !recipients.length && !guideSeen(),
  )
  const [recipientDetailId, setRecipientDetailId] = useState(null)
  const [recipientDetailMode, setRecipientDetailMode] = useState('detail')
  const [recipientHistoryAccess, setRecipientHistoryAccess] = useState(false)
  const [recipientForm, setRecipientForm] = useState(null)
  const [pickingRecipient, setPickingRecipient] = useState(false)
  const [draftPoint, setDraftPoint] = useState(null)
  const [crosshair, setCrosshair] = useState(false)
  const [navigationId, setNavigationId] = useState(null)
  // Navigasi internal menuju titik penerima tanpa paket aktif.
  const [navigationRecipient, setNavigationRecipient] = useState(null)
  // Halaman rute lama dibuka sebagai subview dari tab Dashboard.
  const [routeOpen, setRouteOpen] = useState(false)
  const [packageDatePreset, setPackageDatePreset] = useState(null)
  const [routeFocus, setRouteFocus] = useState(null)
  const [labelScanOpen, setLabelScanOpen] = useState(false)
  const migrationNotified = useRef(false)

  useEffect(() => {
    if (migrationCount > 0 && !migrationNotified.current) {
      migrationNotified.current = true
      notify(`${migrationCount} data penerima dibuat dari paket lama.`)
    }
  }, [migrationCount, notify])

  const todayActiveCount = useMemo(
    () =>
      packages.filter(
        (pkg) =>
          pkg.deliveryDate === todayKey() &&
          (pkg.status === 'pending' || pkg.status === 'delivering'),
      ).length,
    [packages],
  )

  const detailPkg = useMemo(
    () => packages.find((pkg) => pkg.id === detailId) || null,
    [packages, detailId],
  )

  const detailRecipient = useMemo(
    () =>
      detailPkg?.recipientId
        ? recipients.find((recipient) => recipient.id === detailPkg.recipientId) || null
        : null,
    [detailPkg, recipients],
  )

  const formInitial = useMemo(() => {
    if (!form) return null
    if (form.mode === 'add') return form.draft
    return packages.find((pkg) => pkg.id === form.id) || null
  }, [form, packages])

  const formRecipient = useMemo(
    () =>
      form?.mode === 'edit' && formInitial?.recipientId
        ? recipients.find((item) => item.id === formInitial.recipientId) || null
        : null,
    [form, formInitial, recipients],
  )

  const recipientDetail = useMemo(
    () => recipients.find((recipient) => recipient.id === recipientDetailId) || null,
    [recipients, recipientDetailId],
  )

  const recipientOrders = useMemo(
    () =>
      recipientDetailId
        ? packages.filter((pkg) => pkg.recipientId === recipientDetailId)
        : [],
    [packages, recipientDetailId],
  )

  const detailRecipientAggregate = useMemo(
    () =>
      detailRecipient
        ? aggregateRating(
            detailRecipient,
            packages.filter((pkg) => pkg.recipientId === detailRecipient.id),
          )
        : null,
    [detailRecipient, packages],
  )

  const navigationPkg = useMemo(
    () => packages.find((pkg) => pkg.id === navigationId) || null,
    [packages, navigationId],
  )

  useEffect(() => {
    if (!packages.length && !recipients.length) return
    if (navigationPkg) return
    const { lastExportedAt, lastRemindedOn } = backupMeta()
    const now = Date.now()
    if (lastExportedAt && now - lastExportedAt < 7 * 24 * 60 * 60 * 1000) return
    if (lastRemindedOn === todayKey()) return
    markBackupReminded()
    notify(
      'Data pengantaran belum dibackup. Buat cadangan agar tidak hilang.',
      'default',
      { label: 'Buka', onClick: () => setSettingsOpen(true) },
    )
  }, [packages.length, recipients.length, navigationPkg, notify])

  const closeSheets = () => {
    setDetailId(null)
    setForm(null)
    setRecipientDetailId(null)
    setRecipientForm(null)
    setPickingRecipient(false)
    setMovingId(null)
    setDraftPoint(null)
    setCrosshair(false)
  }

  const clearDraft = () => {
    setDraftPoint(null)
    setCrosshair(false)
  }

  const openDetail = (pkgOrId) => {
    if (movingId || pickingRecipient) return
    const id = typeof pkgOrId === 'string' ? pkgOrId : pkgOrId?.id
    if (!id) return
    closeSheets()
    setDetailId(id)
  }

  const openAdd = (point) => {
    closeSheets()
    setForm({ mode: 'add', draft: { lat: point.lat, lng: point.lng } })
  }

  const openEdit = (pkg) => {
    closeSheets()
    setForm({ mode: 'edit', id: pkg.id })
  }

  const handleMapClick = ({ lat, lng }) => {
    setCrosshair(false)
    setDraftPoint({ lat, lng })
  }

  const handleDraftMove = ({ lat, lng }) => {
    setDraftPoint({ lat, lng })
  }

  const handleCrosshairMove = ({ lat, lng }) => {
    setDraftPoint((prev) => (prev ? { ...prev, lat, lng } : { lat, lng }))
  }

  const handleStartCrosshair = ({ lat, lng }) => {
    setCrosshair(true)
    setDraftPoint({ lat, lng })
  }

  const handleConfirmDraft = () => {
    if (!draftPoint) return
    const point = { lat: draftPoint.lat, lng: draftPoint.lng }

    if (pickingRecipient && recipientForm) {
      setRecipientForm((prev) =>
        prev ? { ...prev, data: { ...prev.data, ...point } } : prev,
      )
      setPickingRecipient(false)
      clearDraft()
      setTab('recipients')
      notify('Lokasi penerima dipilih.')
      return
    }

    if (movingId) {
      const moved = packages.find((pkg) => pkg.id === movingId)
      updatePackage(movingId, point)
      if (moved?.recipientId) {
        updateRecipient(moved.recipientId, point)
      }
      setForm({ mode: 'edit', id: movingId })
      setMovingId(null)
      clearDraft()
      setTab('map')
      notify('Lokasi pin diperbarui.')
      return
    }

    clearDraft()
    openAdd(point)
  }

  const handleCancelDraft = () => {
    clearDraft()
  }

  const handleCancelMove = () => {
    setMovingId(null)
    clearDraft()
  }

  const handleCancelPickRecipient = () => {
    setPickingRecipient(false)
    clearDraft()
    setTab('recipients')
  }

  const applyRecipientPhotoChange = (recipientId, photoChange) => {
    if (!recipientId || !photoChange) return
    const run = async () => {
      try {
        if (photoChange.type === 'set') {
          await saveRecipientPhotos(recipientId, photoChange.blobs || [])
          notify(
            photoChange.blobs?.length
              ? 'Foto penerima disimpan.'
              : 'Foto penerima dihapus.',
          )
        } else if (photoChange.type === 'remove') {
          await removeRecipientPhoto(recipientId)
          notify('Foto penerima dihapus.')
        }
      } catch (error) {
        notify(error.message || 'Foto penerima gagal disimpan.', 'error')
      }
    }
    run()
  }

  const handleSubmitPackage = (data, photoChange) => {
    if (!form) return
    if (form.mode === 'add') {
      const key = recipientKey(data)
      const existing = recipients.find((item) => recipientKey(item) === key)
      let recipientId = existing?.id || null
      if (existing) {
        // Pin baru untuk penerima terarsip = aktif lagi, pulihkan otomatis.
        updateRecipient(existing.id, { ...data, archivedAt: null })
      } else {
        const created = addRecipient(data)
        recipientId = created?.id || null
      }
      applyRecipientPhotoChange(recipientId, photoChange)
      setForm(null)
      setTab('map')
      setFocus({ lat: data.lat, lng: data.lng, zoom: 16, ts: Date.now() })
      notify(
        existing?.archivedAt
          ? 'Penerima dipulihkan dari arsip dan datanya diperbarui.'
          : existing
            ? 'Data penerima diperbarui dari pin.'
            : 'Pin disimpan di data penerima.',
      )
      return
    }
    updatePackage(form.id, data)
    setForm(null)
    notify('Paket diperbarui.')
  }

  const handleSaveLabelScan = (data) => {
    const key = recipientKey(data)
    const existing =
      recipients.find((item) => item.id === data.existingId) ||
      recipients.find((item) => recipientKey(item) === key)
    let recipientId = existing?.id || null
    const recipientData = {
      name: data.name,
      phone: data.phone,
      address: data.address,
      note: existing?.note || '',
      lat: data.lat,
      lng: data.lng,
      archivedAt: null,
    }
    if (existing) {
      updateRecipient(existing.id, recipientData)
    } else {
      const created = addRecipient(recipientData)
      recipientId = created?.id || null
    }
    const createdPackage = addPackage({
      name: data.name,
      phone: data.phone,
      address: data.address,
      note: data.note,
      status: 'pending',
      lat: data.lat,
      lng: data.lng,
      recipientId,
      deliveryDate: data.deliveryDate,
      quantity: data.quantity,
      codAmount: data.codAmount,
      trackingNumber: data.trackingNumber,
    })
    if (!createdPackage) {
      notify('Paket dari foto resi gagal disimpan.', 'error')
      return false
    }
    notify(
      existing?.archivedAt
        ? 'Paket tersimpan dan penerima dipulihkan dari arsip.'
        : 'Paket dari foto resi tersimpan.',
    )
    return true
  }

  const handleMovePin = () => {
    if (!form || form.mode !== 'edit') return
    const id = form.id
    setForm(null)
    setPackageDatePreset(null)
    setRouteFocus(null)
    setTab('map')
    setMovingId(id)
    notify('Tap peta untuk memindahkan pin.')
  }

  const handleDeletePackage = (id) => {
    removePackage(id)
    removeProof(id).catch(() => {})
    setDetailId(null)
    notify('Paket dihapus.')
  }

  const handleStatusChange = (id, status) => {
    setStatus(id, status)
    notify(`Status diubah: ${STATUS[status]?.label.toLowerCase() || status}.`)
  }

  const handleShowOnMap = (pkg) => {
    setDetailId(null)
    setPackageDatePreset(null)
    setRouteFocus(null)
    setTab('map')
    setFocus({ lat: pkg.lat, lng: pkg.lng, zoom: 17, ts: Date.now() })
  }

  const handleStartNavigation = (target) => {
    const pkg =
      typeof target === 'string'
        ? packages.find((item) => item.id === target)
        : target
    if (!pkg) return
    closeSheets()
    setRouteFocus(null)
    setNavigationRecipient(null)
    if (pkg.status === 'pending') {
      setStatus(pkg.id, 'delivering')
    }
    setNavigationId(pkg.id)
    notify('Navigasi dimulai. Ikuti petunjuk arah.')
  }

  // Navigasi internal adalah aksi utama di semua titik masuk. Bila
  // penerima punya paket aktif, navigasi memakai paket itu. Bila tidak,
  // navigasi tetap di dalam aplikasi menuju titik penerima.
  const handleStartRecipientNavigation = (recipient, activePkg) => {
    if (activePkg) {
      handleStartNavigation(activePkg)
      return
    }
    if (!recipient) return
    closeSheets()
    setRouteFocus(null)
    setNavigationId(null)
    setNavigationRecipient(recipient)
    notify('Navigasi dimulai. Ikuti petunjuk arah.')
  }

  const handleCloseNavigation = () => {
    if (navigationRecipient) {
      setNavigationRecipient(null)
      setTab('map')
      return
    }
    setNavigationId(null)
    setTab('dashboard')
    setRouteOpen(true)
  }

  const handleNextNavigation = (next) => {
    if (!next) return
    if (next.status === 'pending') {
      setStatus(next.id, 'delivering')
    }
    setNavigationId(next.id)
  }

  const handleOpenRoute = () => {
    closeSheets()
    setRouteFocus(null)
    setPackageDatePreset(null)
    setTab('dashboard')
    setRouteOpen(true)
  }

  const handleOpenPackageDate = (date) => {
    if (!date) return
    setRouteOpen(false)
    setRouteFocus(null)
    setPackageDatePreset({ date, ts: Date.now() })
    setTab('packages')
  }

  const handleOpenRoutePackage = (pkg) => {
    if (!pkg) return
    closeSheets()
    setPackageDatePreset(null)
    setTab('dashboard')
    setRouteOpen(true)
    setRouteFocus({ id: pkg.id, ts: Date.now() })
  }

  const handleTabChange = (next) => {
    if (movingId) setMovingId(null)
    if (pickingRecipient && next !== 'map') setPickingRecipient(false)
    // Mengetuk tab mana pun, termasuk Dashboard, kembali ke halaman
    // utama tab itu dan menutup subview rute.
    setRouteOpen(false)
    setRouteFocus(null)
    if (next !== 'packages') setPackageDatePreset(null)
    clearDraft()
    setTab(next)
  }

  // Dari navbar Peta: mode antar (delivery). Dari Penerima/detail paket:
  // mode detail lengkap. Riwayat pesanan HANYA boleh diakses bila data
  // penerima dibuka lewat navbar Penerima (allowHistory), bukan saat
  // pengiriman paket terbaru/hari ini/berikutnya dari jalur lain.
  const openRecipientDetail = (id, mode = 'detail', allowHistory = false) => {
    closeSheets()
    setRecipientDetailMode(mode)
    setRecipientHistoryAccess(Boolean(allowHistory) && mode === 'detail')
    setRecipientDetailId(id)
  }

  const openEditRecipient = (recipient) => {
    closeSheets()
    setRecipientForm({
      id: recipient.id,
      data: {
        name: recipient.name,
        phone: recipient.phone,
        address: recipient.address,
        note: recipient.note,
        lat: recipient.lat,
        lng: recipient.lng,
      },
    })
  }

  const handleSaveRecipient = (data, photoChange) => {
    if (!recipientForm) return
    updateRecipient(recipientForm.id, data)
    const id = recipientForm.id
    applyRecipientPhotoChange(id, photoChange)
    setRecipientForm(null)
    setRecipientDetailMode('detail')
    setRecipientDetailId(id)
    notify('Data penerima diperbarui.')
  }

  const handleDeleteRecipient = (id) => {
    removeRecipient(id)
    removeRecipientPhoto(id).catch(() => {})
    setRecipientDetailId(null)
    notify('Data penerima dihapus. Riwayat paket tetap tersimpan.')
  }

  const handleOpenGuide = () => {
    markGuideSeen()
    setSettingsOpen(false)
    setGuideOpen(true)
  }

  const handleCloseGuide = () => {
    markGuideSeen()
    setGuideOpen(false)
  }

  const handlePickRecipientOnMap = (values) => {
    setRecipientForm((prev) => (prev ? { ...prev, data: { ...values } } : prev))
    setPickingRecipient(true)
    clearDraft()
    setPackageDatePreset(null)
    setTab('map')
    notify('Tap peta untuk memilih lokasi penerima.')
  }

  const handleEnsureDeliveries = (target) => {
    const list = Array.isArray(target) ? target : target ? [target] : []
    if (!list.length) return
    // Paket baru untuk penerima terarsip memulihkannya otomatis.
    const restored = list.filter((item) => item.archivedAt)
    restored.forEach((item) => updateRecipient(item.id, { archivedAt: null }))
    const result = ensureTodayDeliveries(list)
    setRecipientDetailId(null)
    if (result.created && result.existing) {
      notify(
        `${result.created} paket ditambahkan, ${result.existing} sudah ada di daftar hari ini.`,
      )
    } else if (result.created) {
      notify(`${result.created} paket masuk daftar pengantaran hari ini.`)
    } else {
      notify('Semua penerima sudah masuk daftar hari ini.')
    }
  }

  const handleCancelDelivery = (pkg) => {
    if (
      !pkg ||
      pkg.status === 'delivered' ||
      pkg.status === 'failed' ||
      pkg.status === 'returned'
    ) {
      return
    }
    removePackage(pkg.id)
    notify(`Pengiriman ${pkg.name} dibatalkan.`, 'default', {
      label: 'Urungkan',
      onClick: () => restorePackage(pkg),
    })
  }

  const handleOpenOrderFromRecipient = (pkg) => {
    setRecipientDetailId(null)
    setRouteFocus(null)
    setPackageDatePreset(null)
    setTab('packages')
    setDetailId(pkg.id)
  }

  const handleShowRecipientOnMap = (recipient) => {
    setRecipientDetailId(null)
    setPackageDatePreset(null)
    setTab('map')
    setFocus({ lat: recipient.lat, lng: recipient.lng, zoom: 17, ts: Date.now() })
  }

  const handleOpenRecipientFromPackage = (id) => {
    setDetailId(null)
    setPackageDatePreset(null)
    setRouteFocus(null)
    setTab('recipients')
    setRecipientDetailMode('detail')
    setRecipientHistoryAccess(false)
    setRecipientDetailId(id)
  }

  if (navigationPkg || navigationRecipient) {
    const destinationOnly = !navigationPkg
    const navPkg = navigationPkg || {
      id: `recipient:${navigationRecipient.id}`,
      name: navigationRecipient.name,
      address: navigationRecipient.address || '',
      lat: navigationRecipient.lat,
      lng: navigationRecipient.lng,
      quantity: 0,
      codAmount: 0,
      deliveryDate: todayKey(),
      status: 'pending',
    }
    return (
      <div className="app app--nav">
        <NavigationPage
          key={navPkg.id}
          pkg={navPkg}
          destinationOnly={destinationOnly}
          onClose={handleCloseNavigation}
          onNext={handleNextNavigation}
        />
        <ToastHost />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="app-header">
        <span className="logo" aria-hidden="true">
          <Icon name="pin" size={20} filled />
        </span>
        <div className="brand">
          <strong>KurirPin</strong>
          <span>Pin point kurir paket</span>
        </div>
        <button
          type="button"
          className="header-btn header-btn--theme"
          onClick={() =>
            setTheme(settings.theme === 'dark' ? 'light' : 'dark')
          }
          aria-label={
            settings.theme === 'dark'
              ? 'Ubah ke mode terang'
              : 'Ubah ke mode gelap'
          }
          aria-pressed={settings.theme === 'dark'}
          title={settings.theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        >
          <Icon name={settings.theme === 'dark' ? 'sun' : 'moon'} size={21} />
        </button>
        <button
          type="button"
          className="header-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label="Buka pengaturan"
          title="Pengaturan"
        >
          <Icon name="settings" size={21} />
        </button>
      </header>

      <main className="app-main">
        {tab === 'dashboard' && routeOpen ? (
          <RoutePage
            key={routeFocus ? `focus-${routeFocus.ts}` : 'route'}
            onOpenDetail={openDetail}
            onOpenSettings={() => setSettingsOpen(true)}
            onStartNavigation={handleStartNavigation}
            focus={routeFocus}
            onBack={() => {
              setRouteOpen(false)
              setRouteFocus(null)
            }}
          />
        ) : (
          <>
            {tab === 'map' ? (
              <MapPage
                focus={focus}
                movingId={movingId}
                selectedId={detailId || recipientDetailId}
                pickingRecipient={pickingRecipient}
                draftPoint={draftPoint}
                crosshair={crosshair}
                onMapClick={handleMapClick}
                onDraftMove={handleDraftMove}
                onCrosshairMove={handleCrosshairMove}
                onConfirmDraft={handleConfirmDraft}
                onCancelDraft={handleCancelDraft}
                onStartCrosshair={handleStartCrosshair}
                onOpenDetail={openDetail}
                onOpenRecipientDetail={openRecipientDetail}
                onCancelMove={handleCancelMove}
                onCancelPickRecipient={handleCancelPickRecipient}
              />
            ) : null}
            {tab === 'packages' ? (
              <PackagesPage
                key={packageDatePreset ? `preset-${packageDatePreset.ts}` : 'default'}
                onOpenDetail={openDetail}
                datePreset={packageDatePreset}
                onOpenLabelScan={() => setLabelScanOpen(true)}
              />
            ) : null}
            {tab === 'recipients' ? (
              <RecipientsPage
                onOpenDetail={openRecipientDetail}
                onEnsureDeliveries={handleEnsureDeliveries}
                onOpenLabelScan={() => setLabelScanOpen(true)}
              />
            ) : null}
            {tab === 'dashboard' ? (
              <DashboardPage
                onOpenLabelScan={() => setLabelScanOpen(true)}
                onOpenDate={handleOpenPackageDate}
                onOpenRoute={handleOpenRoute}
                onOpenTab={handleTabChange}
                onOpenDetail={openDetail}
                onStartNavigation={handleStartNavigation}
              />
            ) : null}
          </>
        )}
      </main>

      <BottomNav
        tab={tab}
        onChange={handleTabChange}
        activeCount={todayActiveCount}
      />

      <DetailSheet
        pkg={detailPkg}
        recipient={detailRecipient}
        open={Boolean(detailPkg)}
        onClose={() => setDetailId(null)}
        onEdit={openEdit}
        onDelete={handleDeletePackage}
        onShowOnMap={handleShowOnMap}
        onStatusChange={handleStatusChange}
        onUpdate={updatePackage}
        onOpenRecipient={handleOpenRecipientFromPackage}
        onOpenRoute={handleOpenRoutePackage}
        onStartNavigation={handleStartNavigation}
        recipientAggregate={detailRecipientAggregate}
        myPos={myPos}
      />

      <RecipientDetailSheet
        key={recipientDetailId || 'recipient-detail'}
        recipient={recipientDetail}
        orders={recipientOrders}
        mode={recipientDetailMode}
        allowHistory={recipientHistoryAccess}
        open={Boolean(recipientDetail)}
        onClose={() => setRecipientDetailId(null)}
        onEdit={openEditRecipient}
        onDelete={handleDeleteRecipient}
        onEnsure={handleEnsureDeliveries}
        onCancelDelivery={handleCancelDelivery}
        onShowOnMap={handleShowRecipientOnMap}
        onOpenOrder={handleOpenOrderFromRecipient}
        onStartNavigation={handleStartRecipientNavigation}
        onUpdate={updateRecipient}
        myPos={myPos}
      />

      {form && formInitial ? (
        <PackageForm
          key={
            form.mode === 'edit'
              ? `edit-${form.id}`
              : `add-${form.draft.lat}-${form.draft.lng}`
          }
          open
          mode={form.mode}
          initial={formInitial}
          recipient={formRecipient}
          recipients={recipients}
          onClose={() => setForm(null)}
          onSubmit={handleSubmitPackage}
          onMovePin={form.mode === 'edit' ? handleMovePin : undefined}
        />
      ) : null}

      {recipientForm && !pickingRecipient ? (
        <RecipientForm
          key={`edit-${recipientForm.id}-${recipientForm.data.lat}-${recipientForm.data.lng}`}
          open
          initial={recipientForm.data}
          recipientId={recipientForm.id}
          recipients={recipients}
          onClose={() => setRecipientForm(null)}
          onSubmit={handleSaveRecipient}
          onPickOnMap={handlePickRecipientOnMap}
        />
      ) : null}

      <LabelScanSheet
        open={labelScanOpen}
        recipients={recipients}
        myPos={myPos}
        onClose={() => setLabelScanOpen(false)}
        onSave={handleSaveLabelScan}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenGuide={handleOpenGuide}
      />
      <GuideSheet open={guideOpen} onClose={handleCloseGuide} />
      <ToastHost />
    </div>
  )
}
