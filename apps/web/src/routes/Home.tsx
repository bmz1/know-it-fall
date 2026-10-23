import { authClient, useSession } from "@/auth"
import { OPTION_STYLES } from "@/components/options"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ROOM_CODE_ALPHABET } from "@kif/protocol"
import { Bomb, Circle, Diamond, Loader2, Pencil, Smartphone, Square, Triangle, Tv, type LucideIcon } from "lucide-react"
import { useState } from "react"

type JoinStatus = "idle" | "checking" | "missing" | "offline"

/** Room codes as typed or pasted: uppercase, only code letters, at most 4. */
const cleanCode = (raw: string) =>
  [...raw.toUpperCase()]
    .filter((c) => ROOM_CODE_ALPHABET.includes(c))
    .join("")
    .slice(0, 4)

/** A pasted "Code: abcd" holds the code as a 4-letter word; fall back to filtering the whole paste. */
const codeFromPaste = (text: string) => text.toUpperCase().match(/\b[A-HJ-NP-Z]{4}\b/)?.[0] ?? cleanCode(text)

/** Players land here on their phones and need to be in a game within seconds; hosting is secondary. */
export const Home = () => {
  const { data: session } = useSession()
  return (
    <main className="relative isolate mx-auto flex min-h-svh w-full max-w-sm flex-col px-4 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:max-w-4xl md:justify-center">
      <Backdrop />
      <div className="md:grid md:grid-cols-2 md:items-center md:gap-16">
        <div className="flex flex-col">
          <Brand />
          <JoinForm />
        </div>
        <HostPanel signedIn={!!session} />
      </div>
      <HowItWorks />
      <footer className="mt-auto flex flex-col items-center gap-1 pt-10 text-sm text-muted-foreground md:mt-12">
        <p className="md:hidden">
          Hosting on the TV?{" "}
          <a href="/host/new" className="inline-flex min-h-11 items-center font-semibold text-foreground underline">
            Host a game
          </a>{" "}
          ·{" "}
          <a href="/edit" className="inline-flex min-h-11 items-center font-semibold text-foreground underline">
            Question sets
          </a>
        </p>
        {session && (
          <p>
            Signed in as {session.user.email} ·{" "}
            <button
              className="min-h-11 underline"
              onClick={() => authClient.signOut().then(() => location.reload())}
            >
              Sign out
            </button>
          </p>
        )}
      </footer>
    </main>
  )
}

const Brand = () => (
  <header className="flex flex-col items-center gap-3 md:items-start">
    <div className="flex gap-1.5" aria-hidden>
      {OPTION_STYLES.map(({ bg, icon: Icon }, i) => (
        <span key={i} className={cn("grid size-8 place-items-center rounded-lg", bg)}>
          <Icon className="size-4 fill-white text-white" />
        </span>
      ))}
    </div>
    <h1 className="text-4xl font-black tracking-tight md:text-5xl">Know-It-Fall</h1>
    <p className="text-center text-balance text-muted-foreground md:text-left md:text-lg">
      The party quiz where you sabotage your friends.
    </p>
  </header>
)

/** The four answer shapes, huge and faint behind everything: the game's look without competing with the form. */
const BACKDROP: readonly { icon: LucideIcon; className: string }[] = [
  { icon: Triangle, className: "-top-16 -left-20 size-72 -rotate-12 text-rose-600" },
  { icon: Diamond, className: "top-1/3 -right-24 size-64 rotate-12 text-sky-600" },
  { icon: Circle, className: "-bottom-20 -left-16 size-60 text-amber-500" },
  { icon: Square, className: "-right-10 -bottom-24 size-56 rotate-6 text-emerald-600" },
]

const Backdrop = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    {BACKDROP.map(({ icon: Icon, className }, i) => (
      <Icon key={i} className={cn("absolute fill-current opacity-[0.07]", className)} strokeWidth={0} />
    ))}
  </div>
)

/** Three lines for whoever has never played: who hosts, who plays, and the twist. */
const STEPS: readonly { icon: LucideIcon; bg: string; title: string; body: string }[] = [
  { icon: Tv, bg: "bg-sky-600", title: "A TV hosts", body: "Questions show on the big screen." },
  { icon: Smartphone, bg: "bg-emerald-600", title: "Phones play", body: "Everyone answers on their own phone." },
  { icon: Bomb, bg: "bg-rose-600", title: "Sabotage", body: "Freeze, gloop and bomb your rivals." },
]

const HowItWorks = () => (
  <section aria-label="How it works" className="mt-12 grid gap-3 md:mt-16 md:grid-cols-3 md:gap-6">
    {STEPS.map(({ icon: Icon, bg, title, body }) => (
      <div key={title} className="flex items-center gap-3 rounded-2xl bg-card/60 p-3 backdrop-blur-sm">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-white", bg)}>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="font-bold">{title}</p>
          <p className="text-sm text-muted-foreground">{body}</p>
        </div>
      </div>
    ))}
  </section>
)

const JoinForm = () => {
  const [code, setCode] = useState("")
  const [status, setStatus] = useState<JoinStatus>("idle")
  const [skippedIO, setSkippedIO] = useState(false)
  const [focused, setFocused] = useState(false)
  // Bumped on each miss so the shake replays.
  const [misses, setMisses] = useState(0)

  const join = async (target: string) => {
    if (target.length !== 4 || status === "checking") return
    setStatus("checking")
    try {
      const res = await fetch(`/api/rooms/${target}`)
      if (res.ok) return (location.href = `/play/${target}`)
      setStatus(res.status === 404 ? "missing" : "offline")
      if (res.status === 404) setMisses((n) => n + 1)
    } catch {
      setStatus("offline")
    }
  }

  const change = (next: string, raw: string) => {
    setCode(next)
    setSkippedIO(/[IO]/i.test(raw))
    if (status !== "checking") setStatus("idle")
    // A complete code joins straight away; the button stays for anyone who doesn't trust that.
    if (next.length === 4 && code.length < 4) void join(next)
  }

  const invalid = status === "missing"
  const ready = code.length === 4

  return (
    <form
      className="mt-10 flex flex-col gap-4 md:mt-8"
      onSubmit={(e) => {
        e.preventDefault()
        void join(code)
      }}
    >
      <div>
        <h2 className="text-2xl font-bold">Join a game</h2>
        <p className="text-muted-foreground">Type the 4-letter code on the TV.</p>
      </div>
      <div key={misses} className={cn("relative", misses > 0 && invalid && "motion-safe:animate-shake")}>
        <div className="grid grid-cols-4 gap-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={cn(
                "grid h-16 place-items-center rounded-xl border-2 bg-input/30 text-4xl font-black text-amber-400 transition-colors",
                invalid
                  ? "border-destructive"
                  : focused && i === Math.min(code.length, 3)
                    ? "border-amber-400"
                    : "border-input",
              )}
            >
              {code[i] ?? ""}
            </div>
          ))}
        </div>
        <input
          value={code}
          onChange={(e) => change(cleanCode(e.target.value), e.target.value)}
          onPaste={(e) => {
            e.preventDefault()
            const text = e.clipboardData.getData("text")
            change(codeFromPaste(text), text)
          }}
          onFocus={(e) => {
            setFocused(true)
            e.target.setSelectionRange(code.length, code.length)
          }}
          onBlur={() => setFocused(false)}
          autoFocus
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={4}
          aria-label="Room code, 4 letters"
          aria-invalid={invalid}
          aria-describedby="join-status"
          className="absolute inset-0 size-full cursor-text opacity-0"
        />
      </div>
      <p id="join-status" role="alert" className="text-sm empty:hidden">
        {status === "missing" ? (
          <span className="text-destructive">No game with code {code}. Check the TV.</span>
        ) : status === "offline" ? (
          <span className="text-destructive">Couldn't reach the game. Try again.</span>
        ) : skippedIO ? (
          <span className="text-muted-foreground">Codes never use I or O.</span>
        ) : null}
      </p>
      <Button
        type="submit"
        disabled={!ready || status === "checking"}
        className={cn(
          "h-14 text-lg font-bold",
          ready
            ? "bg-amber-400 text-black hover:bg-amber-300"
            : "bg-muted text-muted-foreground disabled:opacity-100",
        )}
      >
        {status === "checking" ? (
          <>
            <Loader2 className="animate-spin" /> Checking…
          </>
        ) : (
          "Join game"
        )}
      </Button>
    </form>
  )
}

/** Desktop and TV only: phones get the footer links instead, so hosting never competes with joining. */
const HostPanel = ({ signedIn }: { signedIn: boolean }) => (
  <section className="hidden flex-col gap-4 rounded-2xl border bg-card/80 p-8 backdrop-blur-sm md:flex">
    <div>
      <h2 className="text-2xl font-bold">Hosting on a TV or laptop?</h2>
      <p className="text-muted-foreground">Open a room on this screen. Friends join on their phones.</p>
    </div>
    <Button asChild className="h-14 bg-amber-400 text-lg font-bold text-black hover:bg-amber-300">
      <a href="/host/new">
        <Tv className="size-5" /> {signedIn ? "Host a game" : "Sign in to host"}
      </a>
    </Button>
    <Button asChild variant="ghost" className="h-11 self-start">
      <a href="/edit">
        <Pencil /> Your question sets
      </a>
    </Button>
  </section>
)
