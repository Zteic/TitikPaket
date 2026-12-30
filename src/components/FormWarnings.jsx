import Icon from './Icon'
import { duplicatePhoneWarning, findDuplicateByPhone } from '../lib/recipient'

// Peringatan non-blocking saat input: nomor HP sudah dipakai penerima lain.
// Tidak pernah memblokir simpan; kurir tetap yang memutuskan.
export default function FormWarnings({
  recipients = [],
  phone = '',
  excludeId = null,
  onUseExisting = null,
}) {
  const duplicate = findDuplicateByPhone(recipients, phone, excludeId)

  if (!duplicate) return null

  return (
    <div className="form-warnings">
      <p className="form-warning" role="status">
        <Icon name="alert" size={16} />
        <span>
          {duplicatePhoneWarning(duplicate)}
          {onUseExisting ? (
            <>
              {' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => onUseExisting(duplicate)}
              >
                Pakai data penerima ini
              </button>
            </>
          ) : null}
        </span>
      </p>
    </div>
  )
}
