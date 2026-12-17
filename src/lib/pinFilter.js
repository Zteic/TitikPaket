import { isActiveDelivery } from './geo.js'

// Tiga mode tampil pin di navbar Peta:
// - 'all': semua pin penerima/paket tersimpan.
// - 'today': hanya pin yang diantar hari ini (paket aktif terjadwal
//   hari ini, status belum selesai).
// - 'none': semua pin penerima/paket disembunyikan. Pin lokasi kurir
//   dan titik awal bukan pin penerima, jadi tidak ikut hilang.
export const PIN_MODES = ['all', 'today', 'none']

export function isTodayDelivery(pkg, today) {
  return Boolean(pkg) && pkg.deliveryDate === today && isActiveDelivery(pkg)
}

export function filterPinsByMode(pins, mode) {
  if (mode === 'none') return []
  if (mode === 'today') return pins.filter((pin) => pin.todayActive)
  return pins
}
