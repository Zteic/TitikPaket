// Draft perubahan di detail paket. Ketukan status, alasan gagal, dan
// pilihan jadwal ulang hanya mengubah draft ini; data tersimpan dan
// riwayat percobaan antar baru berubah sekali saat tombol Simpan ditekan.

export function createDetailDraft(pkg) {
  return {
    status: pkg?.status || 'pending',
    failureReason: pkg?.failureReason || '',
    rescheduleDate: null,
  }
}

export function isDetailDraftDirty(pkg, draft) {
  if (!pkg || !draft) return false
  return (
    Boolean(draft.rescheduleDate) ||
    draft.status !== pkg.status ||
    (draft.status === 'failed' &&
      draft.failureReason !== (pkg.failureReason || ''))
  )
}

// Hasil satu ketuk Simpan: null bila tidak ada perubahan, jadwal ulang
// bila dipilih, atau satu patch update untuk transisi status akhir.
export function detailSaveAction(pkg, draft) {
  if (!isDetailDraftDirty(pkg, draft)) return null
  if (draft.rescheduleDate) {
    return { type: 'reschedule', date: draft.rescheduleDate }
  }
  return {
    type: 'update',
    patch: {
      status: draft.status,
      failureReason: draft.status === 'failed' ? draft.failureReason : '',
    },
  }
}
