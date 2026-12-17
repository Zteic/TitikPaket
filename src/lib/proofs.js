const DB_NAME = 'kurirpin-proofs'
const PROOF_STORE = 'photos'
const RECIPIENT_STORE = 'recipientPhotos'
const DB_VERSION = 2

export const MAX_RECIPIENT_PHOTOS = 5

let dbPromise = null

function getDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Penyimpanan foto tidak tersedia di browser ini.'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(PROOF_STORE)) {
          db.createObjectStore(PROOF_STORE)
        }
        if (!db.objectStoreNames.contains(RECIPIENT_STORE)) {
          db.createObjectStore(RECIPIENT_STORE)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        dbPromise = null
        reject(request.error || new Error('Gagal membuka penyimpanan foto.'))
      }
    })
  }
  return dbPromise
}

async function putBlob(storeName, key, blob, errorMessage) {
  const db = await getDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).put(blob, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error(errorMessage))
  })
}

async function getBlob(storeName, key, errorMessage) {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const request = tx.objectStore(storeName).get(key)
    request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null)
    request.onerror = () => reject(request.error || new Error(errorMessage))
  })
}

async function getValue(storeName, key, errorMessage) {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const request = tx.objectStore(storeName).get(key)
    request.onsuccess = () => resolve(request.result ?? null)
    request.onerror = () => reject(request.error || new Error(errorMessage))
  })
}

async function removeBlob(storeName, key, errorMessage) {
  const db = await getDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error(errorMessage))
  })
}

async function clearBlobStore(storeName, errorMessage) {
  const db = await getDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error(errorMessage))
  })
}

export function saveProof(packageId, blob) {
  return putBlob(PROOF_STORE, packageId, blob, 'Gagal menyimpan foto bukti.')
}

export function loadProof(packageId) {
  return getBlob(PROOF_STORE, packageId, 'Gagal memuat foto bukti.')
}

export function removeProof(packageId) {
  return removeBlob(PROOF_STORE, packageId, 'Gagal menghapus foto bukti.')
}

// Foto penerima kini berupa daftar maksimal 5 foto. Data lama yang
// tersimpan sebagai satu Blob tunggal dimigrasi menjadi foto pertama.
export function normalizeRecipientPhotos(value) {
  if (value instanceof Blob) return [value]
  if (!Array.isArray(value)) return []
  return value.filter((item) => item instanceof Blob).slice(0, MAX_RECIPIENT_PHOTOS)
}

export async function saveRecipientPhotos(recipientId, blobs) {
  const photos = normalizeRecipientPhotos(blobs)
  if (!photos.length) {
    await removeBlob(RECIPIENT_STORE, recipientId, 'Gagal menghapus foto penerima.')
    return photos
  }
  await putBlob(RECIPIENT_STORE, recipientId, photos, 'Gagal menyimpan foto penerima.')
  return photos
}

export async function loadRecipientPhotos(recipientId) {
  const value = await getValue(RECIPIENT_STORE, recipientId, 'Gagal memuat foto penerima.')
  return normalizeRecipientPhotos(value)
}

export function saveRecipientPhoto(recipientId, blob) {
  return saveRecipientPhotos(recipientId, blob ? [blob] : [])
}

export async function loadRecipientPhoto(recipientId) {
  const photos = await loadRecipientPhotos(recipientId)
  return photos[0] || null
}

export function removeRecipientPhoto(recipientId) {
  return removeBlob(RECIPIENT_STORE, recipientId, 'Gagal menghapus foto penerima.')
}

export function clearProofs() {
  return clearBlobStore(PROOF_STORE, 'Gagal menghapus foto bukti.')
}

export function clearRecipientPhotos() {
  return clearBlobStore(RECIPIENT_STORE, 'Gagal menghapus foto penerima.')
}

async function getAllEntries(storeName, errorMessage) {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const store = tx.objectStore(storeName)
    const keysRequest = store.getAllKeys()
    const valuesRequest = store.getAll()
    tx.oncomplete = () => {
      const entries = {}
      ;(keysRequest.result || []).forEach((key, index) => {
        entries[key] = valuesRequest.result?.[index]
      })
      resolve(entries)
    }
    tx.onerror = () => reject(tx.error || new Error(errorMessage))
  })
}

// Snapshot seluruh foto untuk Urungkan impor backup dan hapus semua
// data, supaya foto ikut pulih utuh.
export async function loadAllPhotos() {
  const [proofs, recipientPhotos] = await Promise.all([
    getAllEntries(PROOF_STORE, 'Gagal memuat foto bukti.'),
    getAllEntries(RECIPIENT_STORE, 'Gagal memuat foto penerima.'),
  ])
  return { proofs, recipientPhotos }
}

export async function restoreAllPhotos(snapshot) {
  await clearProofs()
  await clearRecipientPhotos()
  const proofEntries = Object.entries(snapshot?.proofs || {})
  for (const [key, blob] of proofEntries) {
    if (blob instanceof Blob) await saveProof(key, blob)
  }
  const recipientEntries = Object.entries(snapshot?.recipientPhotos || {})
  for (const [key, value] of recipientEntries) {
    const photos = normalizeRecipientPhotos(value)
    if (photos.length) await saveRecipientPhotos(key, photos)
  }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Foto tidak dapat dibaca.'))
    }
    image.src = url
  })
}

export async function compressImage(file, maxSize = 1280, quality = 0.78) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    throw new Error('Pilih file gambar untuk foto.')
  }
  const image = await loadImage(file)
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Foto tidak dapat diproses.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error('Foto tidak dapat diproses.')
  return blob
}
