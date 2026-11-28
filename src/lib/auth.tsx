import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Dexie from 'dexie'
import { db, DB_NAME } from '../db/db'
import type { Account } from '../db/types'
import {
  KDF_ITERATIONS,
  generateRecoveryCode,
  hashSecret,
  normalizeRecoveryCode,
  uid,
  verifySecret,
} from './crypto'
import { requestPersistentStorage } from './storage'

const SESSION_KEY = 'tcm.session'
const REMEMBER_KEY = 'tcm.rememberedUsername'
const PENDING_RECOVERY_KEY = 'tcm.pendingRecovery'

export const MIN_PASSWORD_LENGTH = 8

export class AuthError extends Error {}

const normalizeUsername = (u: string) => u.trim().toLowerCase()

export function getRememberedUsername(): string {
  return localStorage.getItem(REMEMBER_KEY) ?? ''
}

export interface PendingRecovery {
  accountId: string
  name: string
  code: string
}

/** 剛建立的帳號在使用者按下「開始使用」前，復原碼暫存在這個分頁 */
export function getPendingRecovery(): PendingRecovery | null {
  try {
    const raw = sessionStorage.getItem(PENDING_RECOVERY_KEY)
    return raw ? (JSON.parse(raw) as PendingRecovery) : null
  } catch {
    return null
  }
}

interface AuthApi {
  account: Account | null
  ready: boolean
  signup(input: { name: string; username: string; password: string }): Promise<PendingRecovery>
  startSession(accountId: string): void
  login(username: string, password: string, remember: boolean): Promise<Account>
  logout(): void
  resetPassword(recoveryCode: string, newPassword: string): Promise<Account>
  changePassword(currentPassword: string, newPassword: string): Promise<void>
  wipeDevice(): Promise<void>
}

const AuthContext = createContext<AuthApi | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(() => sessionStorage.getItem(SESSION_KEY))

  // 查詢結果帶著 sessionId，切換帳號時不會誤用上一次（舊工作階段）的結果
  const result = useLiveQuery(
    async () => ({ sessionId, account: sessionId ? ((await db.accounts.get(sessionId)) ?? null) : null }),
    [sessionId],
  )
  const current = result && result.sessionId === sessionId ? result : undefined
  const account = current?.account
  const ready = current !== undefined

  // 工作階段指向已不存在的帳號（例如清除資料後）
  useEffect(() => {
    if (current && current.sessionId && current.account === null) {
      sessionStorage.removeItem(SESSION_KEY)
      setSessionId(null)
    }
  }, [current])

  const startSession = useCallback((accountId: string) => {
    sessionStorage.setItem(SESSION_KEY, accountId)
    sessionStorage.removeItem(PENDING_RECOVERY_KEY)
    setSessionId(accountId)
    void requestPersistentStorage()
  }, [])

  const signup = useCallback<AuthApi['signup']>(async ({ name, username, password }) => {
    const normalized = normalizeUsername(username)
    if (await db.accounts.where('username').equals(normalized).count()) {
      throw new AuthError('此帳號已被使用')
    }
    const code = generateRecoveryCode()
    const [pw, rc] = await Promise.all([hashSecret(password), hashSecret(normalizeRecoveryCode(code))])
    const now = Date.now()
    const account: Account = {
      id: uid(),
      name: name.trim(),
      username: normalized,
      passwordHash: pw.hash,
      passwordSalt: pw.salt,
      recoveryHash: rc.hash,
      recoverySalt: rc.salt,
      kdfIterations: KDF_ITERATIONS,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await db.accounts.add(account)
    } catch (e) {
      if (e instanceof Dexie.ConstraintError) throw new AuthError('此帳號已被使用')
      throw e
    }
    const pending: PendingRecovery = { accountId: account.id, name: account.name, code }
    sessionStorage.setItem(PENDING_RECOVERY_KEY, JSON.stringify(pending))
    return pending
  }, [])

  const login = useCallback<AuthApi['login']>(
    async (username, password, remember) => {
      const normalized = normalizeUsername(username)
      const found = await db.accounts.where('username').equals(normalized).first()
      const ok = found ? await verifySecret(password, found.passwordSalt, found.passwordHash, found.kdfIterations) : false
      if (!found || !ok) throw new AuthError('帳號或密碼錯誤')
      if (remember) localStorage.setItem(REMEMBER_KEY, normalized)
      else localStorage.removeItem(REMEMBER_KEY)
      startSession(found.id)
      return found
    },
    [startSession],
  )

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY)
    setSessionId(null)
  }, [])

  const resetPassword = useCallback<AuthApi['resetPassword']>(async (recoveryCode, newPassword) => {
    const code = normalizeRecoveryCode(recoveryCode)
    if (code.length !== 8) throw new AuthError('復原碼應為 8 碼')
    const accounts = await db.accounts.toArray()
    let matched: Account | undefined
    for (const a of accounts) {
      if (await verifySecret(code, a.recoverySalt, a.recoveryHash, a.kdfIterations)) {
        matched = a
        break
      }
    }
    if (!matched) throw new AuthError('復原碼不正確')
    const pw = await hashSecret(newPassword)
    await db.accounts.update(matched.id, {
      passwordHash: pw.hash,
      passwordSalt: pw.salt,
      kdfIterations: KDF_ITERATIONS,
      updatedAt: Date.now(),
    })
    return matched
  }, [])

  const changePassword = useCallback<AuthApi['changePassword']>(
    async (currentPassword, newPassword) => {
      if (!account) throw new AuthError('請重新登入')
      const ok = await verifySecret(currentPassword, account.passwordSalt, account.passwordHash, account.kdfIterations)
      if (!ok) throw new AuthError('目前密碼不正確')
      const pw = await hashSecret(newPassword)
      await db.accounts.update(account.id, {
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
        kdfIterations: KDF_ITERATIONS,
        updatedAt: Date.now(),
      })
    },
    [account],
  )

  const wipeDevice = useCallback(async () => {
    db.close()
    await Dexie.delete(DB_NAME)
    for (const key of [SESSION_KEY, PENDING_RECOVERY_KEY]) sessionStorage.removeItem(key)
    localStorage.removeItem(REMEMBER_KEY)
    // 重新載入讓資料庫連線與所有畫面狀態歸零
    window.location.replace('/login')
  }, [])

  const value = useMemo<AuthApi>(
    () => ({
      account: account ?? null,
      ready,
      signup,
      startSession,
      login,
      logout,
      resetPassword,
      changePassword,
      wipeDevice,
    }),
    [account, ready, signup, startSession, login, logout, resetPassword, changePassword, wipeDevice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** 已登入頁面使用：保證有帳號 */
export function useAccount(): Account {
  const { account } = useAuth()
  if (!account) throw new Error('useAccount requires a signed-in account')
  return account
}
