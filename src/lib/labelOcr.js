// OCR label paket di perangkat kurir memakai Tesseract.js yang dimuat
// malas hanya saat fitur Foto resi dipakai. Foto tidak dikirim ke server
// mana pun. Yang diunduh dari CDN resmi tesseract.js hanya mesin OCR dan
// data bahasa Indonesia serta Inggris pada pemakaian pertama.

const PHONE_RE = /(?:\+?62|0)[\s.-]?8(?:[\s.-]?\d){7,12}/g
const STOP_LINE_RE =
  /^(cashless|berat|batas kirim|no\.?\s*pesanan|nama produk|sku\b|variasi|qty\b|ongkir|penjual tidak|total\b|subtotal|ekspedisi|layanan\b|reguler\b|express\b|cod\b|bayar di tempat\b)/i
const SENDER_RE = /\b(pengirim|dari|from|seller|penjual)\s*[:-]/i
const RECIPIENT_RE =
  /\b(penerima|kepada|nama penerima|nama|to|recipient)\s*[:-]?\s*(.*)$/i
const ADDRESS_LABEL_RE = /\b(alamat|address)\s*[:-]\s*(.*)$/i

function cleanLine(line) {
  return String(line || '')
    .replace(/[|_~^`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeLabelPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('62')) return `0${digits.slice(2)}`
  if (digits.startsWith('8')) return `0${digits}`
  return digits
}

function phonesIn(text) {
  return [...String(text || '').matchAll(PHONE_RE)].map((match) => ({
    raw: match[0],
    phone: normalizeLabelPhone(match[0]),
    index: match.index,
  }))
}

function stripPhones(text) {
  return cleanLine(
    String(text || '')
      .replace(PHONE_RE, ' ')
      .replace(/\(?\*{3,}\s*\d{4}\)?/g, ' '),
  )
}

function titleishName(value) {
  const name = stripPhones(value)
    .replace(/^(penerima|kepada|nama penerima|nama|to|recipient)\s*[:-]?\s*/i, '')
    .replace(/\b(pengirim|dari|from|seller|penjual)\b.*$/i, '')
    .trim()
  if (!name || name.length < 2 || name.length > 60) return ''
  if (STOP_LINE_RE.test(name)) return ''
  if (/^(shopee|tokopedia|lazada|tiktok|j&t|jne|sicepat|anteraja|ninja|pos indonesia)$/i.test(name)) {
    return ''
  }
  return name
}

function dedupeAddress(parts) {
  const seen = new Set()
  const out = []
  parts
    .join(', ')
    .split(',')
    .map((part) => cleanLine(part))
    .filter(Boolean)
    .forEach((part) => {
      const key = part.toLowerCase().replace(/\s+/g, ' ')
      if (seen.has(key)) return
      seen.add(key)
      out.push(part)
    })
  return out.join(', ')
}

// Parser teks label paket Indonesia. Hasilnya selalu berupa usulan untuk
// diperiksa kurir di form, tidak pernah langsung disimpan.
export function parsePackageLabel(rawText, options = {}) {
  const text = String(rawText || '')
  // Bila posisi kata OCR tersedia, teks kolom Penerima dipisahkan dari
  // kolom Pengirim. Resi dan COD tetap dibaca dari teks penuh label.
  const recipientText = String(options.recipientText || text)
  const lines = recipientText.split(/\r?\n/).map(cleanLine).filter(Boolean)

  const trackingMatch =
    text.match(
      /(?:no\.?\s*resi|kode\s*resi|resi|awb|tracking(?:\s*number)?)\s*[:-]?\s*([A-Z0-9][A-Z0-9-]{7,29})/i,
    ) ||
    text.match(/\b([A-Z]{2,}-[A-Z0-9]{6,})\b/) ||
    text.match(/\b(JP\d{8,}|[A-Z]{2}\d{9,}[A-Z]{0,2})\b/)
  const trackingNumber = trackingMatch ? trackingMatch[1].toUpperCase() : ''

  let codAmount = 0
  const codMatch =
    text.match(
      /(?:cod|bayar di tempat|cash on delivery)[^0-9]{0,16}(?:rp\.?\s*)?([0-9][0-9.]*)/i,
    ) || text.match(/(?:total cod|tagihan)[^0-9]{0,16}(?:rp\.?\s*)?([0-9][0-9.]*)/i)
  if (codMatch) {
    const value = Number(codMatch[1].replaceAll('.', ''))
    if (Number.isFinite(value) && value > 0) codAmount = Math.min(value, 999999999)
  }

  const weightMatch = text.match(/berat\s*[:-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(kg|gr|gram|g)\b/i)
  const weight = weightMatch ? `${weightMatch[1]} ${weightMatch[2].toLowerCase()}` : ''

  // Pisahkan segmen pengirim dan penerima per baris. Pada label dua kolom,
  // OCR sering menggabungkan kolom kiri dan kanan dalam satu baris, jadi
  // teks setelah kata Pengirim tidak boleh masuk data penerima.
  const recipientLines = []
  const senderPhones = new Set()
  let recipientHeaderIndex = -1
  let senderSeen = false

  lines.forEach((line, index) => {
    const senderMatch = line.match(SENDER_RE)
    let left = line
    let right = ''
    if (senderMatch && !/^penjual tidak/i.test(line)) {
      left = cleanLine(line.slice(0, senderMatch.index))
      right = cleanLine(line.slice(senderMatch.index + senderMatch[0].length))
      senderSeen = true
      phonesIn(right).forEach((item) => senderPhones.add(item.phone))
    }
    if (/\b(penerima|kepada|recipient)\b/i.test(left) && recipientHeaderIndex < 0) {
      recipientHeaderIndex = recipientLines.length
    }
    recipientLines.push({ text: left, index, senderOnLine: Boolean(senderMatch), right })
  })

  // Nomor pada baris tepat setelah kepala Pengirim adalah nomor pengirim,
  // contoh label Shopee J&T: baris HOME dan nomor toko dalam satu baris.
  recipientLines.forEach((entry, position) => {
    const previous = recipientLines[position - 1]
    if (previous?.senderOnLine) {
      phonesIn(entry.text).forEach((item) => {
        // Hanya anggap pengirim bila baris itu pendek seperti nama singkat
        // plus nomor, atau nomornya sama dengan nomor di segmen pengirim.
        const rest = stripPhones(entry.text)
        if (rest.length <= 24 || senderPhones.has(item.phone)) {
          senderPhones.add(item.phone)
        }
      })
    }
  })

  let name = ''
  let phone = ''
  const addressParts = []
  let addressStarted = false
  let nameLinePosition = -1

  for (let position = 0; position < recipientLines.length; position += 1) {
    const { text: line } = recipientLines[position]
    if (!line) continue
    if (STOP_LINE_RE.test(line)) {
      if (addressStarted || name) break
      continue
    }
    if (/^(shopee|tokopedia|lazada|tiktok shop|j&t express|jne|sicepat|anteraja|ninja xpress|pos indonesia)\b/i.test(line)) {
      continue
    }
    if (/no\.?\s*resi|batas kirim|no\.?\s*pesanan/i.test(line)) continue
    if (/^[A-Z]{2,4}-[A-Z0-9]{4,}$/.test(line)) continue

    const recipientMatch = line.match(RECIPIENT_RE)
    const addressMatch = line.match(ADDRESS_LABEL_RE)

    if (!phone) {
      const candidate = phonesIn(line).find((item) => !senderPhones.has(item.phone))
      const looksLikeSenderLine =
        senderSeen &&
        recipientHeaderIndex >= 0 &&
        position <= recipientHeaderIndex + 1 &&
        stripPhones(line).length <= 24 &&
        !/^(penerima|kepada|nama|to)\b/i.test(line)
      if (candidate && !looksLikeSenderLine) phone = candidate.phone
    }

    if (addressMatch) {
      addressStarted = true
      if (addressMatch[2]) addressParts.push(stripPhones(addressMatch[2]))
      continue
    }

    if (!name && recipientMatch && /\b(penerima|kepada|nama|to|recipient)\b/i.test(line)) {
      const inline = titleishName(recipientMatch[2] || '')
      if (inline) {
        name = inline
        nameLinePosition = position
        continue
      }
      // Nama ada di baris berikutnya.
      const next = recipientLines[position + 1]?.text || ''
      const nextName = titleishName(next)
      if (nextName && !STOP_LINE_RE.test(next)) {
        name = nextName
        nameLinePosition = position + 1
        position += 1
        continue
      }
      continue
    }

    if (!name && recipientHeaderIndex >= 0 && position > recipientHeaderIndex) {
      const candidate = titleishName(line)
      if (candidate) {
        name = candidate
        nameLinePosition = position
        continue
      }
    }

    if (name && position > nameLinePosition) {
      const cleaned = stripPhones(line)
      if (!cleaned) continue
      if (/^(kota|kabupaten|kecamatan|kelurahan|desa)\b/i.test(cleaned) || addressStarted || cleaned.length >= 8) {
        addressStarted = true
        addressParts.push(cleaned)
      }
    }
  }

  // Label tanpa kepala Penerima: cari nomor penerima dulu, lalu baris nama
  // dan alamat di sekitarnya, tetap mengecualikan nomor pengirim.
  if (!phone) {
    for (const entry of recipientLines) {
      const candidate = phonesIn(entry.text).find((item) => !senderPhones.has(item.phone))
      if (candidate) {
        phone = candidate.phone
        break
      }
    }
  }
  if (!name) {
    const phoneLine = recipientLines.findIndex((entry) =>
      phonesIn(entry.text).some((item) => item.phone === phone),
    )
    const searchFrom = phoneLine > 0 ? phoneLine - 1 : 0
    for (let position = searchFrom; position < recipientLines.length; position += 1) {
      const line = recipientLines[position].text
      if (STOP_LINE_RE.test(line) || /no\.?\s*resi/i.test(line)) continue
      const candidate = titleishName(line)
      if (candidate && !/\b(jl\.?|jalan|rt|rw|kecamatan|kelurahan|kota|kabupaten)\b/i.test(candidate)) {
        name = candidate
        nameLinePosition = position
        break
      }
    }
    if (name && !addressParts.length) {
      for (let position = nameLinePosition + 1; position < recipientLines.length; position += 1) {
        const line = stripPhones(recipientLines[position].text)
        if (!line) continue
        if (STOP_LINE_RE.test(line)) break
        if (/no\.?\s*resi|batas kirim|no\.?\s*pesanan/i.test(line)) continue
        addressParts.push(line)
      }
    }
  }

  const address = dedupeAddress(addressParts)
    .replace(/\bpenjual tidak perlu bayar ongkir ke kurir\b/gi, '')
    .trim()

  const maskedMatch = recipientText.match(/\*{3,}\s*(\d{4})\b/)
  const phoneHint = !phone && maskedMatch ? maskedMatch[1] : ''

  return {
    name,
    phone,
    phoneHint,
    address,
    codAmount,
    trackingNumber,
    weight,
    quantity: 1,
    senderPhones: [...senderPhones],
    rawText: text,
  }
}

let workerPromise = null

async function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      const tesseract = await import('tesseract.js')
      const createWorker = tesseract.createWorker || tesseract.default?.createWorker
      if (!createWorker) throw new Error('Mesin OCR tidak tersedia.')
      return createWorker('ind+eng', 1, {
        logger: (message) => {
          if (!onProgress) return
          const progress = Number(message?.progress)
          onProgress({
            status: message?.status || 'membaca',
            progress: Number.isFinite(progress) ? progress : null,
          })
        },
      })
    })()
    workerPromise.catch(() => {
      workerPromise = null
    })
  }
  return workerPromise
}

export async function terminateLabelOcr() {
  if (!workerPromise) return
  const pending = workerPromise
  workerPromise = null
  try {
    const worker = await pending
    await worker.terminate()
  } catch {
    // Mesin OCR sudah berhenti atau gagal dimuat.
  }
}

async function preprocessImage(file) {
  if (typeof document === 'undefined' || !file?.type?.startsWith('image/')) {
    return file
  }
  try {
    const bitmap = await createImageBitmap(file)
    const maxSide = 2000
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale >= 1 && file.size < 2_500_000) {
      bitmap.close?.()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    context.filter = 'grayscale(1) contrast(1.15)'
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )
    return blob || file
  } catch {
    return file
  }
}

function recipientColumnText(words) {
  if (!Array.isArray(words) || !words.length) return ''
  const normalized = words
    .filter((word) => word?.text && word?.bbox)
    .map((word) => ({
      text: String(word.text),
      x0: Number(word.bbox.x0),
      y0: Number(word.bbox.y0),
      x1: Number(word.bbox.x1),
      y1: Number(word.bbox.y1),
    }))
    .filter((word) => [word.x0, word.y0, word.x1, word.y1].every(Number.isFinite))
  const recipientHead = normalized.find((word) => /^penerima:?$/i.test(word.text))
  const senderHead = normalized.find((word) => /^pengirim:?$/i.test(word.text))
  if (!recipientHead || !senderHead || senderHead.x0 <= recipientHead.x0) return ''
  const splitX = (recipientHead.x1 + senderHead.x0) / 2
  const leftWords = normalized.filter((word) => (word.x0 + word.x1) / 2 < splitX)
  const rows = []
  leftWords
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
    .forEach((word) => {
      const centerY = (word.y0 + word.y1) / 2
      const row = rows.find(
        (item) => Math.abs(item.centerY - centerY) <= Math.max(8, (word.y1 - word.y0) * 0.6),
      )
      if (row) row.words.push(word)
      else rows.push({ centerY, words: [word] })
    })
  return rows
    .sort((a, b) => a.centerY - b.centerY)
    .map((row) =>
      row.words
        .sort((a, b) => a.x0 - b.x0)
        .map((word) => word.text)
        .join(' '),
    )
    .join('\n')
}

export async function recognizePackageLabel(file, onProgress) {
  if (!file) throw new Error('Pilih foto resi dulu.')
  let worker
  try {
    worker = await getWorker(onProgress)
  } catch {
    throw new Error(
      'Mesin OCR gagal dimuat. Periksa internet untuk pemakaian pertama, atau isi form manual.',
    )
  }
  const image = await preprocessImage(file)
  const result = await worker.recognize(image)
  const rawText = result?.data?.text || ''
  if (!rawText.trim()) {
    throw new Error('Teks label tidak terbaca. Coba foto lebih dekat dan terang, atau isi manual.')
  }
  return parsePackageLabel(rawText, {
    recipientText: recipientColumnText(result?.data?.words) || rawText,
  })
}

// Usulan titik dari alamat teks memakai Nominatim OpenStreetMap.
// Hasilnya wajib dikonfirmasi kurir di peta sebelum disimpan.
export async function geocodeAddress(address) {
  const query = String(address || '').trim()
  if (query.length < 4) throw new Error('Alamat terlalu pendek untuk dicari titiknya.')
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', '5')
  url.searchParams.set('countrycodes', 'id')
  url.searchParams.set('q', query)
  let response
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error('Pencarian alamat gagal. Periksa internet atau tap peta manual.')
  }
  if (!response.ok) {
    throw new Error('Pencarian alamat gagal. Tap peta manual untuk menentukan pin.')
  }
  const data = await response.json()
  if (!Array.isArray(data)) return []
  return data
    .map((item) => ({
      lat: Number(item.lat),
      lng: Number(item.lon),
      label: String(item.display_name || query),
    }))
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
}
