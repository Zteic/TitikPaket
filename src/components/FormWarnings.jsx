import Icon from './Icon'
import { usePackages } from '../context/packagesContext'
import {
  duplicatePhoneWarning,
  findDuplicateByPhone,
  problematicWarning,
} from '../lib/recipient'

// Peringatan non-blocking saat input: penerima merah dan nomor duplikat.
// Tidak pernah memblokir simpan; kurir tetap yang memutuskan.
export default function FormWarnings({
  recipients = [],
  phone = '',
  excludeId = null,
  linkedRecipient = null,
  onUseExisting = null,
}) {
  const { packages } = usePackages()
  const duplicate = findDuplicateByPhone(recipients, phone, excludeId)
  const redLinked = problematicWarning(linkedRecipient, packages)
  const redDuplicate =
    duplicate && duplicate.id !== linkedRecipient?.id
      ? problematicWarning(duplicate, packages)
      : ''

  if (!duplicate && !redLinked) return null

  return (
    <div className="form-warnings">
      {redLinked ? (
        <p className="form-warning form-warning--red" role="alert">
          <Icon name="alert" size={16} />
          <span>{redLinked}</span>
        </p>
      ) : null}
      {duplicate ? (
        <p className="form-warning" role={redDuplicate ? 'alert' : 'status'}>
          <Icon name="alert" size={16} />
          <span>
            {duplicatePhoneWarning(duplicate)}
            {redDuplicate ? ` ${redDuplicate}` : ''}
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
      ) : null}
    </div>
  )
}
