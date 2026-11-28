import Dexie, { type EntityTable } from 'dexie'
import type { Account, Meta, Patient, Photo, Visit } from './types'

export const DB_NAME = 'tcm-tongue-diagnosis'

export const db = new Dexie(DB_NAME) as Dexie & {
  accounts: EntityTable<Account, 'id'>
  patients: EntityTable<Patient, 'id'>
  visits: EntityTable<Visit, 'id'>
  photos: EntityTable<Photo, 'id'>
  meta: EntityTable<Meta, 'key'>
}

db.version(1).stores({
  accounts: 'id, &username',
  patients: 'id, accountId, [accountId+chartNo]',
  visits: 'id, accountId, patientId, [accountId+date], [patientId+date]',
  photos: 'id, accountId, patientId, visitId',
  meta: 'key',
})
