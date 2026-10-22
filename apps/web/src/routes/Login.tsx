import { authClient, nextPath } from "@/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { Check, CircleAlert, Eye, EyeOff, Loader2 } from "lucide-react"
import { useRef, useState, type ReactNode } from "react"

type Mode = "in" | "up"

const MIN_PASSWORD = 8

/** Why they're here, from where sign-in will send them next. */
const purpose = (next: string) =>
  next.startsWith("/host") ? "host a game" : next.startsWith("/edit") ? "edit your question sets" : null

const errorMessage = (code: string | undefined, message: string | undefined, switchToSignIn: () => void): ReactNode => {
  if (code === "INVALID_EMAIL_OR_PASSWORD") return "Wrong email or password."
  if (code?.startsWith("USER_ALREADY_EXISTS"))
    return (
      <>
        That email already has an account.{" "}
        <button type="button" className="font-semibold underline" onClick={switchToSignIn}>
          Sign in instead
        </button>
      </>
    )
  if (code === "INVALID_EMAIL") return "That doesn't look like an email address."
  if (code === "PASSWORD_TOO_SHORT") return `Passwords need at least ${MIN_PASSWORD} characters.`
  return message ?? "That didn't work. Try again."
}

/** Only hosts and set authors need an account; players join anonymously. */
export const Login = () => {
  const next = nextPath()
  const why = purpose(next)
  const [mode, setMode] = useState<Mode>(() =>
    new URLSearchParams(location.search).get("mode") === "signup" ? "up" : "in",
  )
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ReactNode>(null)
  const emailInput = useRef<HTMLInputElement>(null)

  const switchMode = (to: Mode) => {
    setMode(to)
    setError(null)
    emailInput.current?.focus()
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    const { error } =
      mode === "in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ name: name.trim() || email.split("@")[0]!, email, password })
    if (error) {
      setBusy(false)
      return setError(errorMessage(error.code, error.message, () => switchMode("in")))
    }
    location.href = next
  }

  const longEnough = password.length >= MIN_PASSWORD

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col gap-8 px-4 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:justify-center">
      <a href="/" className="self-center text-3xl font-black tracking-tight">
        Know-It-Fall
      </a>

      <section className="flex flex-col gap-6 rounded-2xl border bg-card p-5">
        <div role="tablist" aria-label="Account" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(["in", "up"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={cn(
                "h-10 rounded-lg text-sm font-semibold transition-colors",
                mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {m === "in" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-balance">
            {mode === "in" ? "Sign in" : "Create an account"}
            {why && ` to ${why}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            Only hosts need an account. Joining a game?{" "}
            <a href="/" className="font-semibold text-foreground underline">
              Enter a code instead
            </a>
          </p>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              ref={emailInput}
              id="email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              enterKeyHint="next"
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={MIN_PASSWORD}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                enterKeyHint={mode === "in" ? "go" : "next"}
                aria-describedby={mode === "up" ? "password-rule" : undefined}
                className="h-11 pr-12 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
            {mode === "up" && (
              <p
                id="password-rule"
                className={cn("flex items-center gap-1 text-sm", longEnough ? "text-emerald-500" : "text-muted-foreground")}
              >
                {longEnough && <Check className="size-4" />} At least {MIN_PASSWORD} characters
              </p>
            )}
          </div>
          {mode === "up" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">
                Display name <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                enterKeyHint="go"
                className="h-11 text-base"
              />
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="flex gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span>{error}</span>
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-12 text-base font-bold">
            {busy && <Loader2 className="animate-spin" />}
            {mode === "in" ? (busy ? "Signing in…" : "Sign in") : busy ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </section>
    </main>
  )
}
