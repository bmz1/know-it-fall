import { betterAuth } from "better-auth"
import { bearer } from "better-auth/plugins/bearer"
import type { Env } from "./env.js"

/**
 * Better Auth on D1. Built per request because the D1 binding and secret only
 * exist inside a request; the TV, the editor and the API share one origin, so
 * that origin is both the base URL and the only trusted one. Scripts sign in
 * with email and password and send the returned token as a Bearer header.
 */
export const createAuth = (env: Env, request: Request) => {
  const origin = new URL(request.url).origin
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: origin,
    trustedOrigins: [origin],
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    session: { expiresIn: 60 * 60 * 24 * 30 },
    plugins: [bearer()],
  })
}

/** The signed-in user's id, or null. */
export const userIdOf = async (env: Env, request: Request): Promise<string | null> => {
  const session = await createAuth(env, request).api.getSession({ headers: request.headers })
  return session?.user.id ?? null
}
