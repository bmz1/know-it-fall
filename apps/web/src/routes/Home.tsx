import { authClient, useSession } from "@/auth"
import { OPTION_STYLES, optionStyle } from "@/components/options"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { HeroScene } from "@/landing/HeroScene"
import { JoinForm } from "@/landing/JoinForm"
import { Reveal } from "@/landing/motion"
import { PowerUpPlayground } from "@/landing/PowerUpPlayground"
import { RaceDemo } from "@/landing/RaceDemo"
import {
  CATEGORY_ROUNDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  POWER_UPS_PER_ROUND,
  QUESTIONS_PER_ROUND,
  RACE_HEAD_START,
  RACE_LENGTH,
  RACE_MOVES,
} from "@kif/protocol"
import {
  ArrowRight,
  Circle,
  Crown,
  Diamond,
  Hash,
  ImageIcon,
  ListChecks,
  Pencil,
  QrCode,
  Square,
  ThumbsUp,
  Timer,
  Triangle,
  Tv,
  Vote,
  Zap,
  type LucideIcon,
} from "lucide-react"
import type { ReactNode } from "react"

/**
 * Players land here on their phones and need to be in a game within seconds, so the join form
 * stays above the fold everywhere. Everything below it is for whoever hasn't played yet.
 */
export const Home = () => {
  const { data: session } = useSession()
  const signedIn = !!session
  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      <Backdrop />
      <Nav signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <Facts />
        <HowItPlays />
        <PowerUps />
        <Race />
        <YourQuestions signedIn={signedIn} />
        <Faq />
        <FinalCta signedIn={signedIn} />
      </main>
      <Footer email={session?.user.email} />
    </div>
  )
}

const hostLabel = (signedIn: boolean) => (signedIn ? "Host a game" : "Sign in to host")

const Section = ({
  id,
  eyebrow,
  title,
  lede,
  children,
  className,
}: {
  id?: string
  eyebrow: string
  title: ReactNode
  lede?: ReactNode
  children: ReactNode
  className?: string
}) => (
  <section
    id={id}
    aria-labelledby={id && `${id}-title`}
    className={cn("mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 md:py-28", className)}
  >
    <Reveal className="mx-auto mb-12 max-w-2xl text-center md:mb-16">
      <p className="mb-3 text-sm font-bold tracking-widest text-amber-400 uppercase">{eyebrow}</p>
      <h2 id={id && `${id}-title`} className="text-4xl font-black tracking-tight text-balance md:text-5xl">
        {title}
      </h2>
      {lede && <p className="mt-4 text-lg text-balance text-muted-foreground">{lede}</p>}
    </Reveal>
    {children}
  </section>
)

const Logo = () => (
  <a href="/" className="flex min-h-11 items-center gap-2.5 font-black tracking-tight">
    <span className="grid grid-cols-2 gap-0.5" aria-hidden>
      {OPTION_STYLES.map(({ bg }, i) => (
        <span key={i} className={cn("size-2.5 rounded-[3px]", bg)} />
      ))}
    </span>
    Know-It-Fall
  </a>
)

/**
 * Desktop always; phones only once signed in, so players still land on the join form
 * and hosts can reach their sets from anywhere on the page.
 */
const Nav = ({ signedIn }: { signedIn: boolean }) => (
  <header
    className={cn(
      "sticky top-0 z-50 border-b border-white/5 bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:pt-0",
      !signedIn && "hidden md:block",
    )}
  >
    <nav className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6" aria-label="Main">
      <Logo />
      <ul className="hidden gap-6 text-sm font-medium text-muted-foreground lg:flex">
        {[
          ["How it plays", "#how"],
          ["Power-ups", "#power-ups"],
          ["The race", "#race"],
          ["Your questions", "#sets"],
          ["FAQ", "#faq"],
        ].map(([label, href]) => (
          <li key={href}>
            <a href={href} className="transition-colors hover:text-foreground">
              {label}
            </a>
          </li>
        ))}
      </ul>
      <div className="ml-auto flex items-center gap-2">
        {signedIn && (
          <Button asChild variant="outline" className="h-10 rounded-full px-4 font-bold">
            <a href="/edit">
              <Pencil /> My question sets
            </a>
          </Button>
        )}
        <Button
          asChild
          className="hidden h-10 rounded-full bg-amber-400 px-5 font-bold text-black hover:bg-amber-300 md:inline-flex"
        >
          <a href="/host/new">
            <Tv /> {hostLabel(signedIn)}
          </a>
        </Button>
      </div>
    </nav>
  </header>
)

const Hero = ({ signedIn }: { signedIn: boolean }) => (
  <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-8 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-10 md:pt-20 md:pb-16 lg:gap-16">
    <div className="mx-auto flex w-full max-w-sm flex-col md:mx-0 md:max-w-md">
      {/* Signed in, the header already carries the logo. */}
      {!signedIn && (
        <div className="mb-6 flex justify-center md:hidden">
          <Logo />
        </div>
      )}
      <p className="mb-5 hidden w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm font-medium text-muted-foreground md:inline-flex">
        <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400" />
        Party trivia for {MIN_PLAYERS}–{MAX_PLAYERS} friends, one TV
      </p>
      <h1 className="text-center text-[2.6rem] leading-[1.02] font-black tracking-tight text-balance sm:text-5xl md:text-left lg:text-6xl">
        The party quiz where you{" "}
        <span className="bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 bg-clip-text text-transparent">
          sabotage
        </span>{" "}
        your friends.
      </h1>
      <p className="mt-5 text-center text-lg text-balance text-muted-foreground md:text-left">
        Questions on the TV, answers on your phones. Freeze, gloop and bomb whoever&rsquo;s winning, then settle it in a
        race to the line.
      </p>

      <div className="mt-8 rounded-3xl border border-white/10 bg-card/70 p-5 shadow-2xl shadow-black/40 backdrop-blur-md">
        <JoinForm />
      </div>

      <p className="mt-5 text-center text-sm text-muted-foreground md:text-left">
        On the big screen?{" "}
        <a
          href="/host/new"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline"
        >
          {signedIn ? "Open a room" : "Sign in to host"} <ArrowRight className="size-4" />
        </a>
      </p>
    </div>
    <HeroScene />
  </section>
)

const FACTS: readonly { value: string; label: string }[] = [
  { value: `${MIN_PLAYERS}–${MAX_PLAYERS}`, label: "players in one room" },
  { value: "~20", label: "minutes a game" },
  { value: "0", label: "apps to install" },
  { value: "3", label: "ways to ruin a friend" },
]

const Facts = () => (
  <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 md:grid-cols-4">
      {FACTS.map(({ value, label }) => (
        <div key={label} className="flex flex-col items-center gap-1 bg-background p-6 text-center">
          <dt className="order-2 text-sm text-muted-foreground">{label}</dt>
          <dd className="order-1 text-4xl font-black tracking-tight tabular-nums md:text-5xl">{value}</dd>
        </div>
      ))}
    </dl>
  </div>
)

const STEPS: readonly { icon: LucideIcon; bg: string; title: string; body: ReactNode }[] = [
  {
    icon: QrCode,
    bg: "bg-sky-600",
    title: "Scan in, show your face",
    body: "Scan the QR code on the TV, pick a name, then snap a selfie, doodle on it, or draw yourself from scratch.",
  },
  {
    icon: Vote,
    bg: "bg-violet-600",
    title: "Vote the category",
    body: "Four categories, majority wins. Once a game you can force your pick over everyone else's. They will remember.",
  },
  {
    icon: Zap,
    bg: "bg-rose-600",
    title: "Hit the leader",
    body: `Before each question, aim a power-up at anyone. You get ${POWER_UPS_PER_ROUND} a round, and the leader wears a crown, so you know where they're going.`,
  },
  {
    icon: Timer,
    bg: "bg-amber-500",
    title: "Answer fast, answer once",
    body: "Ten seconds, one tap, no take-backs. Right beats wrong, and right and fast beats right: the first three correct get a bonus.",
  },
]

const HowItPlays = () => (
  <Section
    id="how"
    eyebrow="How it plays"
    title="Jackbox-easy to join. Not easy to win."
    lede={`${CATEGORY_ROUNDS} rounds of ${QUESTIONS_PER_ROUND} questions, then a race decides it. Phones stay simple, the TV does the drama.`}
  >
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map(({ icon: Icon, bg, title, body }, i) => (
        <li key={title}>
          <Reveal delay={i * 90} className="h-full">
            <div className="relative flex h-full flex-col gap-4 overflow-hidden rounded-3xl border bg-card/60 p-6 backdrop-blur-sm">
              <span className="absolute -top-4 -right-1 text-8xl font-black text-white/[0.04] tabular-nums" aria-hidden>
                {i + 1}
              </span>
              <span className={cn("grid size-12 place-items-center rounded-2xl text-white shadow-lg", bg)}>
                <Icon className="size-6" />
              </span>
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="text-muted-foreground">{body}</p>
            </div>
          </Reveal>
        </li>
      ))}
    </ol>
    <Reveal className="mt-6">
      <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-amber-400/20 bg-amber-400/[0.06] p-6 sm:flex-row">
        <p className="flex items-center gap-3 font-semibold">
          <Crown className="size-6 shrink-0 text-amber-400" />
          Breaks between rounds wait until everyone taps ready. Go get a drink.
        </p>
        <ScoreChips />
      </div>
    </Reveal>
  </Section>
)

const ScoreChips = () => (
  <div className="flex flex-wrap justify-center gap-2 text-sm font-bold">
    {[
      ["Correct", "+1000"],
      ["1st", "+500"],
      ["2nd", "+300"],
      ["3rd", "+150"],
    ].map(([label, pts]) => (
      <span key={label} className="rounded-full bg-zinc-900 px-3 py-1 ring-1 ring-white/10">
        <span className="text-muted-foreground">{label}</span> <span className="text-emerald-400">{pts}</span>
      </span>
    ))}
  </div>
)

const PowerUps = () => (
  <Section
    id="power-ups"
    eyebrow="Power-ups"
    title={
      <>
        Go on. <span className="text-sky-300">Freeze</span> someone.
      </>
    }
    lede="This is what lands on your friend's phone the second answering opens. Every effect clears itself after a few seconds, which is a few seconds they aren't answering."
  >
    <PowerUpPlayground />
  </Section>
)

const Race = () => (
  <Section
    id="race"
    eyebrow="The finale"
    title="Three rounds of points. One race for the win."
    lede="Your score buys a head start, not the trophy. In the race only the first three right answers move, and the power-ups keep flying."
  >
    <div className="grid items-center gap-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Reveal>
        <RaceDemo />
      </Reveal>
      <Reveal delay={120}>
        <ul className="flex flex-col gap-5">
          <RaceRule n="1" title="Rank sets the start">
            First place starts {RACE_HEAD_START} steps up a {RACE_LENGTH}-step track. Last place starts on the line.
          </RaceRule>
          <RaceRule n="2" title="Fastest three move">
            The first three correct answers run {RACE_MOVES.map((m) => `+${m}`).join(", ")}. Everyone else stands
            still.
          </RaceRule>
          <RaceRule n="3" title="First over the line wins">
            Comebacks happen. Especially when the leader is frozen.
          </RaceRule>
        </ul>
      </Reveal>
    </div>
  </Section>
)

const RaceRule = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => (
  <li className="flex gap-4">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-400 font-black text-black">{n}</span>
    <div>
      <p className="text-lg font-bold">{title}</p>
      <p className="text-muted-foreground">{children}</p>
    </div>
  </li>
)

const QUESTION_KINDS: readonly { icon: LucideIcon; title: string; body: string }[] = [
  { icon: ListChecks, title: "Multiple choice", body: "Two to four answers, one right." },
  { icon: ThumbsUp, title: "True or false", body: "Quick, cruel, perfect for bombs." },
  { icon: Hash, title: "Closest number", body: "Nearest guess wins. Exact hits score extra." },
  { icon: ImageIcon, title: "Pictures", body: "“Which city is this?” Shown on the TV." },
]

const YourQuestions = ({ signedIn }: { signedIn: boolean }) => (
  <Section
    id="sets"
    eyebrow="Your questions"
    title="Write the quiz only your friends could lose."
    lede="Inside jokes, your city, last summer's trip. Write a set on your phone in minutes, or play the built-in sample set tonight."
  >
    <div className="grid items-center gap-10 md:grid-cols-2">
      <Reveal>
        <EditorMock />
      </Reveal>
      <Reveal delay={120} className="flex flex-col gap-6">
        <ul className="grid gap-3 sm:grid-cols-2">
          {QUESTION_KINDS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3 rounded-2xl border bg-card/60 p-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-amber-400" />
              <div>
                <p className="font-bold">{title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <Button asChild variant="outline" className="h-12 self-center rounded-full px-6 text-base font-bold md:self-start">
          <a href="/edit">
            <Pencil /> {signedIn ? "Your question sets" : "Start writing a set"}
          </a>
        </Button>
      </Reveal>
    </div>
  </Section>
)

/** A stylised set editor card, not the real one: enough to show what authoring looks like. */
const EditorMock = () => (
  <div aria-hidden className="relative mx-auto max-w-md">
    <div className="absolute -inset-6 -z-10 rounded-full bg-gradient-to-tr from-sky-600/20 via-violet-600/15 to-rose-600/20 blur-3xl" />
    <div className="rotate-[-1.5deg] rounded-3xl border border-white/10 bg-zinc-900 p-5 shadow-2xl shadow-black/50">
      <div className="mb-4 flex items-center justify-between">
        <p className="font-bold">Our trip to Lisbon</p>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-400">Saved</span>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-zinc-950 p-4 ring-1 ring-white/5">
        <div className="flex gap-2 text-xs font-semibold">
          {["Multiple choice", "True / false", "Number"].map((k, i) => (
            <span key={k} className={cn("rounded-full px-2.5 py-1", i === 0 ? "bg-white text-black" : "bg-zinc-800 text-zinc-400")}>
              {k}
            </span>
          ))}
        </div>
        <p className="rounded-xl bg-zinc-900 px-3 py-2.5 font-semibold ring-1 ring-white/10">
          Who got lost on the way back from the castle?
          <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-amber-400 motion-safe:animate-pulse" />
        </p>
        <div className="grid grid-cols-2 gap-2">
          {["Bob", "Bob again", "Ana", "Everyone but Dani"].map((label, i) => {
            const { bg, icon: Icon } = optionStyle(i)
            return (
              <div key={label} className="flex items-center gap-2 rounded-xl bg-zinc-900 p-2 text-sm ring-1 ring-white/10">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-md", bg)}>
                  <Icon className="size-3 fill-white text-white" />
                </span>
                <span className="truncate">{label}</span>
                {i === 1 && <span className="ml-auto size-2 shrink-0 rounded-full bg-emerald-400" />}
              </div>
            )
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500">Question 4 of 18 · Category: The trip</p>
    </div>
  </div>
)

const FAQS: readonly { q: string; a: ReactNode }[] = [
  {
    q: "Does everyone need an account?",
    a: "No. Players just type the code from the TV. Only the person hosting signs in, so their question sets stay theirs.",
  },
  {
    q: "What do we need?",
    a: "A TV or laptop with a browser for the host screen, and a phone each. Nothing to download, nothing to pair.",
  },
  {
    q: "Can friends play from somewhere else?",
    a: "Not yet. Know-It-Fall is built for one room: everyone looks at the same screen and hears the same groans.",
  },
  {
    q: "What if someone's phone dies?",
    a: "Their spot is held. Open the game again on any browser and you're back in, with your score. Questions skip you in the meantime.",
  },
  {
    q: "Isn't sabotage a bit unfair?",
    a: `It's perfectly fair: everyone gets the same ${POWER_UPS_PER_ROUND} power-ups each round, whatever their score. Who they aim at is between you and them.`,
  },
  {
    q: "How long does a game take?",
    a: "Around twenty minutes of play. Breaks between rounds last as long as you like.",
  },
]

const Faq = () => (
  <Section id="faq" eyebrow="FAQ" title="Questions, answered. For once.">
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      {FAQS.map(({ q, a }) => (
        <details
          key={q}
          className="group rounded-2xl border bg-card/60 px-5 transition-colors open:border-white/20 open:bg-card"
        >
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
            {q}
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-full bg-white/5 text-xl transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="pb-5 text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  </Section>
)

const FinalCta = ({ signedIn }: { signedIn: boolean }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 md:pb-28">
    <Reveal>
      <div className="relative overflow-hidden rounded-[2rem] bg-amber-400 px-6 py-16 text-center text-black md:py-20">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <Triangle className="absolute -top-10 -left-10 size-40 -rotate-12 fill-current opacity-10" strokeWidth={0} />
          <Diamond className="absolute top-6 -right-8 size-32 rotate-12 fill-current opacity-10" strokeWidth={0} />
          <Circle className="absolute -bottom-12 left-1/4 size-32 fill-current opacity-10" strokeWidth={0} />
          <Square className="absolute -right-6 -bottom-10 size-36 rotate-6 fill-current opacity-10" strokeWidth={0} />
        </div>
        <h2 className="relative text-4xl font-black tracking-tight text-balance md:text-6xl">
          TV on. Phones out. Friendships tested.
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg font-medium text-black/70">
          Open a room on the big screen and you&rsquo;re playing in under a minute.
        </p>
        <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild className="h-14 rounded-full bg-black px-8 text-lg font-bold text-white hover:bg-zinc-800">
            <a href="/host/new">
              <Tv className="size-5" /> {hostLabel(signedIn)}
            </a>
          </Button>
          <Button
            asChild
            variant="ghost"
            className="h-14 rounded-full px-8 text-lg font-bold text-black hover:bg-black/10 hover:text-black"
          >
            <a href="#top" onClick={joinFromTop}>
              I have a code
            </a>
          </Button>
        </div>
      </div>
    </Reveal>
  </section>
)

/** Back to the code boxes, with the keyboard up, for someone who scrolled past them. */
const joinFromTop = (e: React.MouseEvent) => {
  e.preventDefault()
  window.scrollTo({ top: 0, behavior: "smooth" })
  document.querySelector<HTMLInputElement>('input[aria-label^="Room code"]')?.focus({ preventScroll: true })
}

const Footer = ({ email }: { email: string | undefined }) => (
  <footer className="border-t border-white/5">
    <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground sm:px-6 md:flex-row md:justify-between">
      <Logo />
      <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6">
        <a href="/host/new" className="inline-flex min-h-11 items-center hover:text-foreground">
          Host a game
        </a>
        <a href="/edit" className="inline-flex min-h-11 items-center hover:text-foreground">
          Question sets
        </a>
        {email ? (
          <button
            className="min-h-11 hover:text-foreground"
            onClick={() => authClient.signOut().then(() => location.reload())}
          >
            Sign out {email}
          </button>
        ) : (
          <a href="/login" className="inline-flex min-h-11 items-center hover:text-foreground">
            Sign in
          </a>
        )}
      </nav>
    </div>
  </footer>
)

/** The four answer shapes, huge and faint behind the hero: the game's look without competing with the form. */
const BACKDROP: readonly { icon: LucideIcon; className: string }[] = [
  { icon: Triangle, className: "-top-16 -left-20 size-72 -rotate-12 text-rose-600" },
  { icon: Diamond, className: "top-[28rem] -right-24 size-64 rotate-12 text-sky-600" },
  { icon: Circle, className: "top-[40rem] -left-28 size-60 text-amber-500" },
  { icon: Square, className: "-top-24 right-1/3 size-56 rotate-6 text-emerald-600" },
]

const Backdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60rem] overflow-hidden">
    <div className="absolute inset-0 bg-radial-[at_70%_0%] from-amber-400/10 via-transparent to-transparent to-60%" />
    {BACKDROP.map(({ icon: Icon, className }, i) => (
      <Icon key={i} className={cn("absolute fill-current opacity-[0.07]", className)} strokeWidth={0} />
    ))}
  </div>
)
