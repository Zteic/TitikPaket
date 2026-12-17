import { useState } from 'react'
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
  removeProof,
  removeRecipientPhoto,
  restoreAllPhotos,
  saveRecipientPhotos,
} from '../lib/proofs'
import {
  backupMeta,
  downloadBackupFile,
  parseBackup,
} from '../lib/storage'
import { backupStatusInfo, partitionExampleData } from '../lib/uxRilis3'

// Urutan Pengaturan: bantuan dulu, lalu titik awal, data dan backup,
// tampilan, dan hapus data paling bawah sebagai zona berbahaya.
export default function SettingsSheet({
  open,
  onClose,
  onOpenGuide,
  onPickStartPoint,
}) {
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
  const [startName, setStartName] = useState('')
  const effectiveStartName =
    startName || settings.startPoint?.label || 'Gudang'
  const backup = backupStatusInfo(backupMeta().lastExportedAt)
  const example = partitionExampleData(packages, recipients)
  const hasExample =
    example.exampleRecipients.length > 0 || example.examplePackages.length > 0

  const handleExport = () => {
    try {
      downloadBackupFile(packages, recipients)
      notify(
        'File backup JSON dibuat dan unduhan dimulai. Periksa folder unduhan. Foto tidak ikut file backup.',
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

  const handleClearExample = async () => {
    if (!hasExample) return
    if (
      !window.confirm(
        `Bersihkan data contoh saja? ${example.exampleRecipients.length} penerima contoh dan ${example.examplePackages.length} paket contoh beserta fotonya dihapus. Data asli Anda tidak disentuh.`,
      )
    ) {
      return
    }
    const snapshot = await snapshotAll()
    replaceAll(example.keptPackages, example.keptRecipients)
    await Promise.allSettled([
      ...example.exampleRecipients.map((item) => removeRecipientPhoto(item.id)),
      ...example.examplePackages.map((item) => removeProof(item.id)),
    ])
    notify(
      'Data contoh dibersihkan. Data asli tetap tersimpan.',
      'default',
      undoRestoreAll(snapshot),
    )
  }

  const handleSetStartFromMe = async () => {
    const previous = settings.startPoint
    const label = effectiveStartName.trim() || 'Gudang'
    if (
      previous &&
      !window.confirm(
        `Ganti titik awal ${previous.label} menjadi ${label} dari lokasi Anda sekarang? Titik awal mengalahkan lokasi sekarang untuk urutan rute.`,
      )
    ) {
      return
    }
    try {
      const point = await locate()
      setStartPoint({ ...point, label })
      setStartName('')
      notify(`Titik awal ${label} disimpan dari lokasi Anda.`, 'default', {
        label: 'Urungkan',
        onClick: () => setStartPoint(previous),
      })
    } catch (error) {
      notify(error.message || 'Gagal mengambil lokasi.', 'error')
    }
  }

  const handleRenameStart = () => {
    if (!settings.startPoint) return
    const previous = settings.startPoint
    const label = effectiveStartName.trim() || 'Gudang'
    if (label === previous.label) return
    setStartPoint({ ...previous, label })
    setStartName('')
    notify(`Nama titik awal diganti menjadi ${label}.`, 'default', {
      label: 'Urungkan',
      onClick: () => setStartPoint(previous),
    })
  }

  const loadDemo = () => {
    if (
      (packages.length || recipients.length) &&
      !window.confirm(
        'Tambahkan data contoh berlabel Contoh? Data asli Anda tetap ada dan contoh bisa dibersihkan sendiri nanti tanpa menghapus data asli.',
      )
    ) {
      return
    }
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
        isExample: true,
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
        isExample: true,
      })
      if (pkg) createdPackages += 1
    })

    notify(
      `${createdRecipients.size} penerima dan ${createdPackages} paket contoh berlabel Contoh ditambahkan. Bersihkan lewat tombol Bersihkan data contoh di sini.`,
    )
  }

  return (
    <Sheet open={open} title="Pengaturan" onClose={onClose}>
      <div className="settings">
        <section>
          <h3 className="section-title">Bantuan dan panduan</h3>
          <p className="section-desc">
            Alur singkat, arti ikon peta, aturan simpan, contoh data, dan
            cara backup, dengan tombol aksi langsung.
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--dark btn--sm"
              onClick={onOpenGuide}
            >
              <Icon name="message" size={16} />
              Buka Panduan
            </button>
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Titik awal antar</h3>
          <p className="section-desc">
            Titik berangkat untuk menyusun urutan antar terdekat, misalnya
            gudang. Titik awal tersimpan mengalahkan lokasi sekarang:
            paket berikutnya dan rute dihitung dari titik ini, bukan GPS
            Anda saat ini, sampai Anda memilih Pakai lokasi sekarang di
            Rute hari ini.
          </p>
          {settings.startPoint ? (
            <div className="start-point">
              <Icon name="target" size={18} />
              <div>
                <strong>{settings.startPoint.label}</strong>
                <span>Titik tersimpan di peta</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  const previous = settings.startPoint
                  if (
                    !window.confirm(
                      `Hapus titik awal ${previous.label}? Urutan rute kembali memakai lokasi Anda saat ini.`,
                    )
                  ) {
                    return
                  }
                  setStartPoint(null)
                  setStartName('')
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
            <p className="empty-inline">
              Belum ada titik awal. Urutan memakai lokasi Anda saat ini.
            </p>
          )}
          <label className="field">
            <span>Nama titik awal</span>
            <input
              type="text"
              value={effectiveStartName}
              maxLength={40}
              placeholder="cth. Gudang"
              onChange={(event) => setStartName(event.target.value)}
            />
          </label>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onPickStartPoint?.(effectiveStartName)}
            >
              <Icon name="map" size={16} />
              Pilih di peta
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleSetStartFromMe}
              disabled={locating}
            >
              <Icon name="locate" size={16} />
              {locating ? 'Mengambil lokasi...' : 'Ambil lokasi saya'}
            </button>
            {settings.startPoint &&
            effectiveStartName.trim() !== settings.startPoint.label ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={handleRenameStart}
              >
                <Icon name="check" size={16} />
                Simpan nama
              </button>
            ) : null}
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Data dan backup</h3>
          <p className="section-desc">
            Data paket dan penerima tersimpan offline di perangkat ini.
            {` ${backup.label}. ${backup.detail}`}
          </p>
          {backup.stale && (packages.length || recipients.length) ? (
            <p className="save-warning" role="alert">
              Backup sudah basi. Buat backup JSON baru agar data tidak
              hilang saat cache browser dibersihkan.
            </p>
          ) : null}
          <div className="btn-row">
            <button type="button" className="btn btn--dark btn--sm" onClick={handleExport}>
              <Icon name="download" size={16} />
              Ekspor backup JSON
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => document.getElementById('titikpaket-import')?.click()}
            >
              <Icon name="upload" size={16} />
              Impor backup
            </button>
            <input
              id="titikpaket-import"
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImport}
            />
          </div>
          <p className="section-desc">
            Data contoh berlabel Contoh pada kartu penerima dan paket,
            jadi tidak tertukar dengan data asli dan bisa dibersihkan
            sendiri.
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn--ghost btn--sm" onClick={loadDemo}>
              Muat contoh data
            </button>
            {hasExample ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={handleClearExample}
              >
                <Icon name="trash" size={16} />
                Bersihkan data contoh
              </button>
            ) : null}
          </div>
        </section>

        <div className="divider" />

        <section>
          <h3 className="section-title">Tampilan</h3>
          <p className="section-desc">
            Pilih tema dan ukuran teks. Perubahan langsung tersimpan di
            perangkat ini.
          </p>
          <div className="setting-block">
            <span className="setting-label">Tema</span>
            <div
              className="segmented segmented--three"
              role="group"
              aria-label="Tema tampilan"
            >
              <button
                type="button"
                className={`segment ${settings.theme === 'system' ? 'is-active' : ''}`}
                onClick={() => setTheme('system')}
                aria-pressed={settings.theme === 'system'}
              >
                Ikuti perangkat
              </button>
              <button
                type="button"
                className={`segment ${settings.theme === 'light' ? 'is-active' : ''}`}
                onClick={() => setTheme('light')}
                aria-pressed={settings.theme === 'light'}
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
          <h3 className="section-title">Zona berbahaya</h3>
          <p className="section-desc">
            Menghapus semua data asli dan contoh sekaligus. Untuk contoh
            saja gunakan Bersihkan data contoh di bagian Data dan backup.
          </p>
          <div className="btn-row">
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

        <p className="about">
          TitikPaket v{APP_VERSION} • {packages.length} paket • {recipients.length}{' '}
          penerima • Peta OpenStreetMap
        </p>
      </div>
    </Sheet>
  )
}
