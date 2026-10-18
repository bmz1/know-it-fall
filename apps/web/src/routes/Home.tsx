import { authClient, useSession } from "@/auth"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useState } from "react"

export const Home = () => {
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const { data: session } = useSession()

  // The TV hosts as a signed-in author, so the VIP can pick from their sets.
  const hostGame = async () => {
    if (!session) return (location.href = "/login?next=/")
    const res = await fetch("/api/rooms", { method: "POST" })
    if (!res.ok) return setError("Could not open a room")
    const { code } = (await res.json()) as { code: string }
    location.href = `/host/${code}`
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <h1 className="text-center text-4xl font-black tracking-tight">Know-It-Fall</h1>
      <Card>
        <CardHeader>
          <CardTitle>Join a game</CardTitle>
          <CardDescription>Enter the code shown on the TV.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              location.href = `/play/${code.toUpperCase()}`
            }}
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={4}
              placeholder="ROOM"
              autoCapitalize="characters"
              aria-label="Room code"
              className="text-center text-lg uppercase tracking-widest"
            />
            <Button type="submit" disabled={code.length !== 4}>
              Join
            </Button>
          </form>
        </CardContent>
      </Card>
      <Button variant="secondary" size="lg" onClick={hostGame}>
        {session ? "Host a game on this screen" : "Sign in to host a game"}
      </Button>
      <Button variant="link" asChild>
        <a href={session ? "/edit" : "/login?next=/edit"}>Edit question sets</a>
      </Button>
      {session && (
        <p className="text-center text-sm text-muted-foreground">
          Signed in as {session.user.email} ·{" "}
          <button className="underline" onClick={() => authClient.signOut().then(() => location.reload())}>
            sign out
          </button>
        </p>
      )}
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
    </main>
  )
}
