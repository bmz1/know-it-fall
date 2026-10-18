import { createAuthClient } from "better-auth/react"

// Same origin as the API, so no base URL is needed.
export const authClient = createAuthClient()

export const useSession = () => authClient.useSession()

/** Go somewhere after signing in, e.g. `/login?next=/edit`. Only same-site paths. */
export const nextPath = () => {
  const next = new URLSearchParams(location.search).get("next")
  return next?.startsWith("/") && !next.startsWith("//") ? next : "/"
}
