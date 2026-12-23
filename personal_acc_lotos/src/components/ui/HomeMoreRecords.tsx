import type { UserRecord } from '../../types/records'
import { RecordCard } from './RecordCard'
import './HomeMoreRecords.css'

type HomeMoreRecordsProps = {
  records: UserRecord[]
  onOpenRecord: (record: UserRecord) => void
  onOpenRecords: () => void
}

export function HomeMoreRecords({
  records,
  onOpenRecord,
  onOpenRecords,
}: HomeMoreRecordsProps) {
  if (records.length === 0) {
    return null
  }

  return (
    <section className="home-more-records" aria-label="Ещё записи">
      <div className="home-more-records__head">
        <h3 className="lotos-section-title home-more-records__title">Ещё записи</h3>
        <button type="button" className="home-more-records__link" onClick={onOpenRecords}>
          Все записи
        </button>
      </div>
      <div className="home-more-records__list">
        {records.map((record) => (
          <RecordCard
            key={record.id}
            record={record}
            onClick={() => onOpenRecord(record)}
          />
        ))}
      </div>
    </section>
  )
}
