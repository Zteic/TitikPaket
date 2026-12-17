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
import {
  loadProof,
  loadRecipientPhotos,
  removeProof,
  removeRecipientPhoto,
  saveProof,
  saveRecipientPhotos,
} from './lib/proofs'
import { mergePhotoGallery, mergeRecipientUpdate } from './lib/uxSafety'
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
    storageError,
    retryStorage,
    restorePackageSnapshot,
    restoreRecipientSnapshot,
    updatePackage,
    removePackage,
    setStatus,
    addRecipient,
    addPackage,
    updateRecipient,
    removeRecipient,
    ensureTodayDeliveries,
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
  const [moveReturn, setMoveReturn] = useState(null)
  const [focusTarget, setFocusTarget] = useState(null)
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
    if (form.draftValues) return form.draftValues
    if (form.mode === 'add') return form.draft
    return packages.find((pkg) => pkg.id === form.id) || null
  }, [form, packages])

  const formBaseline = useMemo(() => {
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

  // Pin target selalu tampil di Peta walau filter hari ini aktif.
  const showPinTarget = (pinId, name, point, zoom = 16) => {
    const target = {
      pinId,
      name,
      lat: point.lat,
      lng: point.lng,
      zoom,
      ts: Date.now(),
    }
    setFocus(target)
    setFocusTarget(target)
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

  const returnToFormAfterPick = (point, message) => {
    if (pickingRecipient && recipientForm) {
      if (point) {
        setRecipientForm((prev) =>
          prev ? { ...prev, data: { ...prev.data, ...point } } : prev,
        )
      }
      setPickingRecipient(false)
      clearDraft()
      setTab('recipients')
      notify(message)
      return true
    }
    if (movingId && moveReturn) {
      setForm({
        ...moveReturn,
        draftValues: point
          ? { ...moveReturn.draftValues, ...point }
          : moveReturn.draftValues,
      })
      setMoveReturn(null)
      setMovingId(null)
      clearDraft()
      setTab('map')
      notify(message)
      return true
    }
    return false
  }

  const handleConfirmDraft = () => {
    if (!draftPoint) return
    const point = { lat: draftPoint.lat, lng: draftPoint.lng }
    if (
      returnToFormAfterPick(
        point,
        'Titik dipilih, tersimpan setelah menekan Simpan.',
      )
    ) {
      return
    }
    clearDraft()
    openAdd(point)
  }

  const handleCancelDraft = () => {
    if (
      returnToFormAfterPick(
        null,
        'Pindah pin dibatalkan, isian form tetap utuh.',
      )
    ) {
      return
    }
    clearDraft()
  }

  const handleCancelMove = handleCancelDraft
  const handleCancelPickRecipient = handleCancelDraft

  // Foto dari form pin baru ditambahkan ke galeri lama, bukan
  // mengganti seluruhnya. Mengembalikan hasil supaya toast jujur.
  const applyPhotoAdditions = async (recipientId, blobs) => {
    if (!recipientId || !blobs?.length) return { ok: true, skipped: 0 }
    try {
      const current = await loadRecipientPhotos(recipientId)
      const merged = mergePhotoGallery(current, blobs)
      await saveRecipientPhotos(recipientId, merged.photos)
      return { ok: true, skipped: merged.skipped, full: merged.full }
    } catch (error) {
      return { ok: false, error }
    }
  }

  const handleSubmitPackage = async (data, photoChange, options = {}) => {
    if (!form) return
    if (form.mode === 'add') {
      const key = recipientKey(data)
      const existing = recipients.find((item) => recipientKey(item) === key)
      if (existing && options.updateRecipient === false) {
        setForm(null)
        setTab('map')
        showPinTarget(existing.id, existing.name, existing)
        notify(`Pin ${existing.name} ditampilkan di peta. Data lama tidak diubah.`)
        return
      }
      let recipientId = existing?.id || null
      let createdRecipient = null
      const existingIndex = existing
        ? recipients.findIndex((item) => item.id === existing.id)
        : -1
      let previousPhotos = []
      if (existing) {
        try {
          previousPhotos = await loadRecipientPhotos(existing.id)
        } catch {
          previousPhotos = []
        }
        updateRecipient(existing.id, mergeRecipientUpdate(existing, data))
      } else {
        createdRecipient = addRecipient(data)
        recipientId = createdRecipient?.id || null
      }
      const photoResult = await applyPhotoAdditions(
        recipientId,
        photoChange?.blobs,
      )
      setForm(null)
      setTab('map')
      if (recipientId) showPinTarget(recipientId, data.name, data)
      const baseMessage = existing?.archivedAt
        ? 'Penerima dipulihkan dari arsip dan datanya diperbarui.'
        : existing
          ? 'Data penerima diperbarui dari pin.'
          : 'Pin disimpan di data penerima.'
      if (!photoResult.ok) {
        notify(
          'Pin tersimpan, tetapi foto gagal disimpan di perangkat. Penyimpanan mungkin penuh.',
          'error',
        )
        return
      }
      const skippedNote = photoResult.skipped
        ? ` ${photoResult.skipped} foto tidak ditambahkan karena galeri sudah penuh (maks 5).`
        : ''
      notify(`${baseMessage} Pin ${data.name} ditampilkan di peta.${skippedNote}`, 'default', {
        label: 'Urungkan',
        onClick: () => {
          if (existing) {
            restoreRecipientSnapshot(existing, existingIndex)
            saveRecipientPhotos(existing.id, previousPhotos).catch(() => {})
          } else if (createdRecipient) {
            removeRecipient(createdRecipient.id)
            removeRecipientPhoto(createdRecipient.id).catch(() => {})
          }
        },
      })
      return
    }
    const snapshot = packages.find((pkg) => pkg.id === form.id)
    const snapshotIndex = packages.findIndex((pkg) => pkg.id === form.id)
    updatePackage(form.id, data)
    setForm(null)
    notify('Paket diperbarui.', 'default', {
      label: 'Urungkan',
      onClick: () => snapshot && restorePackageSnapshot(snapshot, snapshotIndex),
    })
  }

  const handleSaveLabelScan = (data, options = {}) => {
    const key = recipientKey(data)
    const existing =
      recipients.find((item) => item.id === data.existingId) ||
      recipients.find((item) => recipientKey(item) === key)
    let recipientId = existing?.id || null
    let createdRecipient = null
    const existingIndex = existing
      ? recipients.findIndex((item) => item.id === existing.id)
      : -1
    if (existing) {
      if (options.updateRecipient === false) {
        if (existing.archivedAt) {
          updateRecipient(existing.id, { archivedAt: null })
        }
      } else {
        updateRecipient(
          existing.id,
          mergeRecipientUpdate(existing, {
            name: data.name,
            phone: data.phone,
            address: data.address,
            lat: data.lat,
            lng: data.lng,
          }),
        )
      }
    } else {
      createdRecipient = addRecipient({
        name: data.name,
        phone: data.phone,
        address: data.address,
        note: '',
        lat: data.lat,
        lng: data.lng,
        archivedAt: null,
      })
      recipientId = createdRecipient?.id || null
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
      'default',
      {
        label: 'Urungkan',
        onClick: () => {
          removePackage(createdPackage.id)
          if (existing) restoreRecipientSnapshot(existing, existingIndex)
          else if (createdRecipient) removeRecipient(createdRecipient.id)
        },
      },
    )
    return true
  }

  const handleMovePin = (values) => {
    if (!form) return
    setMoveReturn({ ...form, draftValues: values })
    setForm(null)
    setPackageDatePreset(null)
    setRouteFocus(null)
    setTab('map')
    setMovingId(form.mode === 'edit' ? form.id : 'add-pin')
    setDraftPoint(
      values && Number.isFinite(values.lat)
        ? { lat: values.lat, lng: values.lng }
        : null,
    )
    notify('Tap peta untuk memindahkan pin. Isian form tetap tersimpan sebagai draft.')
  }

  const handleDeletePackage = async (id) => {
    const snapshot = packages.find((pkg) => pkg.id === id)
    const snapshotIndex = packages.findIndex((pkg) => pkg.id === id)
    let proofBlob = null
    try {
      proofBlob = await loadProof(id)
    } catch {
      proofBlob = null
    }
    removePackage(id)
    removeProof(id).catch(() => {})
    setDetailId(null)
    notify(
      `Paket ${snapshot?.name || ''} dihapus beserta riwayat, penilaian, dan foto buktinya.`,
      'default',
      {
        label: 'Urungkan',
        onClick: () => {
          if (snapshot) restorePackageSnapshot(snapshot, snapshotIndex)
          if (proofBlob) saveProof(id, proofBlob).catch(() => {})
        },
      },
    )
  }

  const handleStatusChange = (id, status) => {
    const snapshot = packages.find((pkg) => pkg.id === id)
    const snapshotIndex = packages.findIndex((pkg) => pkg.id === id)
    setStatus(id, status)
    notify(
      `Status diubah: ${STATUS[status]?.label.toLowerCase() || status}.`,
      'default',
      {
        label: 'Urungkan',
        onClick: () =>
          snapshot && restorePackageSnapshot(snapshot, snapshotIndex),
      },
    )
  }

  const handleShowOnMap = (pkg) => {
    setDetailId(null)
    setPackageDatePreset(null)
    setRouteFocus(null)
    setTab('map')
    showPinTarget(pkg.recipientId || pkg.id, pkg.name, pkg, 17)
    notify(`Pin ${pkg.name} ditampilkan di peta.`)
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
    const wasPending = pkg.status === 'pending'
    const snapshotIndex = packages.findIndex((item) => item.id === pkg.id)
    if (wasPending) {
      setStatus(pkg.id, 'delivering')
    }
    setNavigationId(pkg.id)
    notify(
      wasPending
        ? 'Navigasi dimulai. Status menjadi Sedang diantar.'
        : 'Navigasi dimulai. Ikuti petunjuk arah.',
      'default',
      wasPending
        ? {
            label: 'Urungkan status',
            onClick: () => restorePackageSnapshot(pkg, snapshotIndex),
          }
        : null,
    )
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
    // Pindah tab saat memilih titik sama dengan batal: kembali ke form
    // asal dengan draft utuh, bukan membuang isian.
    if ((movingId && moveReturn) || (pickingRecipient && recipientForm)) {
      returnToFormAfterPick(
        null,
        'Pindah pin dibatalkan, isian form tetap utuh.',
      )
      return
    }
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
    const data = {
      name: recipient.name,
      phone: recipient.phone,
      address: recipient.address,
      note: recipient.note,
      lat: recipient.lat,
      lng: recipient.lng,
    }
    setRecipientForm({ id: recipient.id, data, baseline: data })
  }

  const handleSaveRecipient = async (data, photoChange) => {
    if (!recipientForm) return
    const id = recipientForm.id
    const snapshot = recipients.find((item) => item.id === id)
    const snapshotIndex = recipients.findIndex((item) => item.id === id)
    let previousPhotos = null
    if (photoChange) {
      try {
        previousPhotos = await loadRecipientPhotos(id)
      } catch {
        previousPhotos = null
      }
    }
    updateRecipient(id, data)
    let photoOk = true
    if (photoChange?.type === 'set') {
      try {
        await saveRecipientPhotos(id, photoChange.blobs || [])
      } catch {
        photoOk = false
      }
    }
    setRecipientForm(null)
    setRecipientDetailMode('detail')
    setRecipientDetailId(id)
    if (!photoOk) {
      notify(
        'Data penerima diperbarui, tetapi foto gagal disimpan di perangkat. Penyimpanan mungkin penuh.',
        'error',
      )
      return
    }
    notify('Data penerima diperbarui.', 'default', {
      label: 'Urungkan',
      onClick: () => {
        if (snapshot) restoreRecipientSnapshot(snapshot, snapshotIndex)
        if (previousPhotos) {
          saveRecipientPhotos(id, previousPhotos).catch(() => {})
        }
      },
    })
  }

  const handleDeleteRecipient = async (id) => {
    const snapshot = recipients.find((item) => item.id === id)
    const snapshotIndex = recipients.findIndex((item) => item.id === id)
    const linkedIds = packages
      .filter((pkg) => pkg.recipientId === id)
      .map((pkg) => pkg.id)
    let photos = []
    try {
      photos = await loadRecipientPhotos(id)
    } catch {
      photos = []
    }
    removeRecipient(id)
    removeRecipientPhoto(id).catch(() => {})
    setRecipientDetailId(null)
    notify(
      `Data penerima ${snapshot?.name || ''} dihapus beserta galeri foto, catatan pribadi, dan penilaian. Paket lama tetap ada tanpa tautan penerima.`,
      'default',
      {
        label: 'Urungkan',
        onClick: () => {
          if (snapshot) {
            restoreRecipientSnapshot(snapshot, snapshotIndex, linkedIds)
          }
          if (photos.length) saveRecipientPhotos(id, photos).catch(() => {})
        },
      },
    )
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
    notify('Tap peta untuk memilih lokasi penerima. Isian form tetap tersimpan sebagai draft.')
  }

  const handleEnsureDeliveries = (target) => {
    const list = Array.isArray(target) ? target : target ? [target] : []
    if (!list.length) return
    const restored = list.filter((item) => item.archivedAt)
    restored.forEach((item) => updateRecipient(item.id, { archivedAt: null }))
    const result = ensureTodayDeliveries(list)
    setRecipientDetailId(null)
    const undo = {
      label: 'Urungkan',
      onClick: () => {
        ;(result.additions || []).forEach((pkg) => removePackage(pkg.id))
        restored.forEach((item) =>
          updateRecipient(item.id, { archivedAt: item.archivedAt }),
        )
      },
    }
    const restoredNote = restored.length
      ? ` ${restored.length} penerima dipulihkan dari arsip.`
      : ''
    if (result.created && result.existing) {
      notify(
        `${result.created} paket ditambahkan, ${result.existing} sudah ada di daftar hari ini.${restoredNote}`,
        'default',
        undo,
      )
    } else if (result.created) {
      notify(
        `${result.created} paket masuk daftar pengantaran hari ini.${restoredNote}`,
        'default',
        undo,
      )
    } else {
      notify('Semua penerima sudah masuk daftar hari ini.')
    }
  }

  const handleCancelDelivery = async (pkg) => {
    if (
      !pkg ||
      pkg.status === 'delivered' ||
      pkg.status === 'failed' ||
      pkg.status === 'returned'
    ) {
      return
    }
    const snapshotIndex = packages.findIndex((item) => item.id === pkg.id)
    let proofBlob = null
    try {
      proofBlob = await loadProof(pkg.id)
    } catch {
      proofBlob = null
    }
    removePackage(pkg.id)
    removeProof(pkg.id).catch(() => {})
    notify(`Pengiriman ${pkg.name} dibatalkan.`, 'default', {
      label: 'Urungkan',
      onClick: () => {
        restorePackageSnapshot(pkg, snapshotIndex)
        if (proofBlob) saveProof(pkg.id, proofBlob).catch(() => {})
      },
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
    showPinTarget(recipient.id, recipient.name, recipient, 17)
    notify(`Pin ${recipient.name} ditampilkan di peta.`)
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

  const storageBanner = storageError ? (
    <div className="storage-banner" role="alert">
      <Icon name="alert" size={18} />
      <span>{storageError.message}</span>
      <button
        type="button"
        className="btn btn--accent btn--sm"
        onClick={() => {
          if (retryStorage()) notify('Data berhasil tersimpan di perangkat.')
        }}
      >
        Coba simpan lagi
      </button>
    </div>
  ) : null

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
        {storageBanner}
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
          className="header-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label="Buka pengaturan"
          title="Pengaturan"
        >
          <Icon name="settings" size={21} />
        </button>
      </header>
      {storageBanner}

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
                focusTarget={focusTarget}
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
          baseline={formBaseline}
          recipient={formRecipient}
          recipients={recipients}
          onClose={() => setForm(null)}
          onSubmit={handleSubmitPackage}
          onMovePin={handleMovePin}
        />
      ) : null}

      {recipientForm && !pickingRecipient ? (
        <RecipientForm
          key={`edit-${recipientForm.id}`}
          open
          initial={recipientForm.data}
          baseline={recipientForm.baseline}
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
