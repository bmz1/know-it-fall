import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useState } from "react"

export const Home = () => {
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)

  const hostGame = async () => {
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
        Host a game on this screen
      </Button>
      <Button variant="link" asChild>
        <a href="/edit">Edit question sets</a>
      </Button>
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
    </main>
  )
}
