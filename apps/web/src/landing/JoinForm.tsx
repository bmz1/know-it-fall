import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ROOM_CODE_ALPHABET } from "@kif/protocol"
import { Loader2 } from "lucide-react"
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

/** Four letter boxes over one hidden input; a complete code joins straight away. */
export const JoinForm = () => {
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
      className="flex flex-col gap-4"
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
