import { Editor } from "@/routes/Editor"
import { Home } from "@/routes/Home"
import { Host } from "@/routes/Host"
import { Play } from "@/routes/Play"

// Three routes is not enough to justify a router dependency yet.
export const App = () => {
  const [, section, code] = window.location.pathname.split("/")
  switch (section) {
    case "host":
      return <Host code={code?.toUpperCase()} />
    case "play":
      return <Play code={code?.toUpperCase()} />
    case "edit":
      return <Editor />
    default:
      return <Home />
  }
}
