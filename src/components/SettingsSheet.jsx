import { useRef } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { APP_VERSION } from '../lib/constants'
import { buildDemoData, buildDemoPhotoBlobs } from '../lib/demoData'
import {
  clearProofs,
  clearRecipientPhotos,
  loadAllPhotos,
  restoreAllPhotos,
  saveRecipientPhotos,
} from '../lib/proofs'
import { buildBackup, markBackupExported, parseBackup } from '../lib/storage'
import { formatCoordinate } from '../lib/utils'

export default function SettingsSheet({ open, onClose, onOpenGuide }) {
  const {
    packages,
    recipients,
    settings,
    restorePackage,
    addRecipient,
    replaceAll,
    clearAll,
    setStartPoint,
    setTheme,
    setTextSize,
    locate,
    locating,
  } = usePackages()
  const { notify } = useToast()
  const fileRef = useRef(null)

  const handleExport = () => {
    try {
      const data = buildBackup(packages, recipients)
      const text = JSON.stringify(data, null, 2)
      const blob = new Blob([text], { type: 'application/json' })
      if (!blob.size) throw new Error('File backup kosong.')
      const url = URL.createObjectURL(blob)
      const date = new Date().toISOString().slice(0, 10)
      const link = document.createElement('a')
      link.href = url
      link.download = `kurirpin-backup-${date}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 4000)
      // Ditandai berhasil hanya setelah file benar-benar dibuat dan
      // unduhan dimulai. Foto tidak ikut file backup.
      markBackupExported()
      notify(
        'File backup dibuat dan unduhan dimulai. Periksa folder unduhan. Foto tidak ikut file backup.',
      )
    } catch {
      notify(
        'Backup gagal dibuat. Data belum tercadangkan, coba lagi.',
        'error',
      )
    }
  }

  const snapshotAll = async () => {
    let photos = { proofs: {}, recipientPhotos: {} }
    try {
      photos = await loadAllPhotos()
    } catch {
      photos = { proofs: {}, recipientPhotos: {} }
    }
    return { packages, recipients, photos }
  }

  const undoRestoreAll = (snapshot) => ({
    label: 'Urungkan',
    onClick: async () => {
      replaceAll(snapshot.packages, snapshot.recipients)
      try {
        await restoreAllPhotos(snapshot.photos)
        notify('Data sebelumnya dipulihkan utuh termasuk foto.')
      } catch {
        notify(
          'Data dipulihkan, tetapi foto gagal dipulihkan di perangkat.',
          'error',
        )
      }
    },
  })

  const handleImport = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const data = parseBackup(text)
      if (
        !window.confirm(
          `Impor ${data.packages.length} paket dan ${data.recipients.length} penerima? Data saat ini, termasuk riwayat, penilaian, catatan pribadi, dan semua foto, akan diganti.`,
        )
      ) {
        return
      }
      const snapshot = await snapshotAll()
      replaceAll(data.packages, data.recipients)
      await Promise.allSettled([clearProofs(), clearRecipientPhotos()])
      notify(
        `${data.packages.length} paket dan ${data.recipients.length} penerima diimpor.`,
        'default',
        undoRestoreAll(snapshot),
      )
    } catch (error) {
      notify(error.message || 'Gagal impor backup.', 'error')
    }
  }

  const handleClearAll = async () => {
    if (
      !window.confirm(
        'Hapus semua paket dan data penerima? Riwayat, penilaian, catatan pribadi, galeri foto penerima, dan foto bukti ikut hilang.',
      )
    ) {
      return
    }
    const snapshot = await snapshotAll()
    clearAll()
    await Promise.allSettled([clearProofs(), clearRecipientPhotos()])
    notify('Semua data dihapus.', 'default', undoRestoreAll(snapshot))
  }

  const handleSetStartFromMe = async () => {
    try {
      const point = await locate()
      const previous = settings.startPoint
      setStartPoint({ ...point, label: 'Lokasi saya' })
      notify('Titik awal disimpan dari lokasi Anda.', 'default', {
        label: 'Urungkan',
        onClick: () => setStartPoint(previous),
      })
    } catch (error) {
      notify(error.message || 'Gagal mengambil lokasi.', 'error')
    }
  }

  const loadDemo = () => {
    if (packages.length || recipients.length) return
    const demo = buildDemoData()
    const createdRecipients = new Map()

    demo.recipients.forEach((item) => {
      const recipient = addRecipient({
        name: item.name,
        phone: item.phone,
        address: item.address,
        note: item.note,
        lat: item.lat,
        lng: item.lng,
        rating: item.rating,
        ratingTags: item.ratingTags,
        ratedAt: item.ratedAt,
        privateNote: item.privateNote || '',
        archivedAt: item.archivedAt || null,
      })
      if (recipient) {
        createdRecipients.set(item.key, recipient)
      }
    })

    const firstRecipient = createdRecipients.values().next().value
    if (firstRecipient) {
      saveRecipientPhotos(firstRecipient.id, buildDemoPhotoBlobs()).catch(
        () =>
          notify('Foto contoh gagal disimpan di perangkat.', 'error'),
      )
    }

    let createdPackages = 0
    demo.packages.forEach((item) => {
      const recipient = createdRecipients.get(item.recipientKey)
      if (!recipient) return
      const pkg = restorePackage({
        name: item.name,
        phone: item.phone,
        address: item.address,
        note: item.note,
        status: item.status,
        failureReason: item.failureReason,
        lat: item.lat,
        lng: item.lng,
        recipientId: recipient.id,
        deliveryDate: item.deliveryDate,
        quantity: item.quantity,
        codAmount: item.codAmount || 0,
        courierRating: item.courierRating || null,
        courierRatingTags: item.courierRatingTags || [],
        courierRatedAt: item.courierRatedAt || null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })
      if (pkg) createdPackages += 1
    })

    notify(
      `${createdRecipients.size} penerima dan ${createdPackages} riwayat paket contoh ditambahkan.`,
    )
  }

  return (
    <Sheet open={open} title="Pengaturan" onClose={onClose}>
      <div className="settings">
        <section>
          <h3 className="section-title">Tampilan</h3>
          <p className="section-desc">
            Pilih tema dan ukuran teks. Perubahan langsung tersimpan di perangkat
            ini.
          </p>
          <div className="setting-block">
            <span className="setting-label">Tema</span>
            <div className="segmented" role="group" aria-label="Tema tampilan">
              <button
                type="button"
                className={`segment ${settings.theme === 'dark' ? '' : 'is-active'}`}
                onClick={() => setTheme('light')}
                aria-pressed={settings.theme !== 'dark'}
              >
                Terang
              </button>
              <button
                type="button"
                className={`segment ${settings.theme === 'dark' ? 'is-active' : ''}`}
                onClick={() => setTheme('dark')}
                aria-pressed={settings.theme === 'dark'}
              >
                Gelap
              </button>
            </div>
          </div>
          <div className="setting-block">
            <span className="setting-label">Ukuran teks</span>
            <div
              className="segmented segmented--three"
              role="group"
              aria-label="Ukuran teks"
            >
              <button
                type="button"
                className={`segment ${settings.textSize === 'normal' ? 'is-active' : ''}`}
                onClick={() => setTextSize('normal')}
                aria-pressed={settings.textSize === 'normal'}
              >
                Normal
              </button>
              <button
                type="button"
                className={`segment ${settings.textSize === 'large' ? 'is-active' : ''}`}
                onClick={() => setTextSize('large')}
                aria-pressed={settings.textSize === 'large'}
              >
                Besar
              </button>
              <button
                type="button"
                className={`segment ${settings.textSize === 'xlarge' ? 'is-active' : ''}`}
                onClick={() => setTextSize('xlarge')}
                aria-pressed={settings.textSize === 'xlarge'}
              >
                Sangat besar
              </button>
            </div>
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Titik awal / gudang</h3>
          <p className="section-desc">
            Dipakai sebagai titik berangkat saat menyusun rute antar terdekat.
          </p>
          {settings.startPoint ? (
            <div className="start-point">
              <Icon name="target" size={18} />
              <div>
                <strong>{settings.startPoint.label}</strong>
                <span className="mono">
                  {formatCoordinate(settings.startPoint.lat)},{' '}
                  {formatCoordinate(settings.startPoint.lng)}
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  const previous = settings.startPoint
                  if (!window.confirm('Hapus titik awal ini?')) return
                  setStartPoint(null)
                  notify('Titik awal dihapus.', 'default', {
                    label: 'Urungkan',
                    onClick: () => setStartPoint(previous),
                  })
                }}
                aria-label="Hapus titik awal"
              >
                <Icon name="trash" size={18} />
              </button>
            </div>
          ) : (
            <p className="empty-inline">Belum ada titik awal.</p>
          )}
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleSetStartFromMe}
              disabled={locating}
            >
              <Icon name="locate" size={16} />
              {locating ? 'Mengambil lokasi...' : 'Ambil lokasi saya'}
            </button>
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Data & backup</h3>
          <p className="section-desc">
            Data paket dan penerima tersimpan offline di perangkat ini. Backup
            rutin agar tidak hilang saat cache browser dibersihkan.
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleExport}>
              <Icon name="download" size={16} />
              Ekspor backup
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => fileRef.current?.click()}
            >
              <Icon name="upload" size={16} />
              Impor backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImport}
            />
          </div>
          <div className="btn-row">
            {packages.length === 0 && recipients.length === 0 ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={loadDemo}>
                Muat contoh data
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--danger-ghost btn--sm"
              onClick={handleClearAll}
            >
              <Icon name="trash" size={16} />
              Hapus semua data
            </button>
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Bantuan</h3>
          <p className="section-desc">
            Lihat alur singkat, arti ikon peta, dan legenda status pengantaran.
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onOpenGuide}
            >
              <Icon name="flag" size={16} />
              Panduan singkat
            </button>
          </div>
        </section>

        <div className="divider" />

        <p className="about">
          KurirPin v{APP_VERSION} • {packages.length} paket • {recipients.length}{' '}
          penerima • Peta OpenStreetMap
        </p>
      </div>
    </Sheet>
  )
}
