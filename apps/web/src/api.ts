/** JSON fetch against our API; throws the server's `error` message on failure. */
export const api = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  })
  if (res.status === 401) {
    location.href = `/login?next=${encodeURIComponent(location.pathname)}`
    throw new Error("Sign in first")
  }
  const body = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new Error((body as { error?: string } | null)?.error ?? `Request failed (${res.status})`)
  return body as T
}

/** crypto.randomUUID only exists in secure contexts; phones on a LAN dev server aren't one. */
export const newId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
