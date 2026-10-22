import { Editor } from "@/routes/Editor"
import { Home } from "@/routes/Home"
import { Host, HostNew } from "@/routes/Host"
import { Login } from "@/routes/Login"
import { Play } from "@/routes/Play"
import { SetEditor } from "@/routes/SetEditor"

// A handful of routes is still not enough to justify a router dependency.
export const App = () => {
  const [, section, param] = window.location.pathname.split("/")
  switch (section) {
    case "host":
      return param === "new" ? <HostNew /> : <Host code={param?.toUpperCase()} />
    case "play":
      return <Play code={param?.toUpperCase()} />
    case "login":
      return <Login />
    case "edit":
      return param ? <SetEditor id={param} /> : <Editor />
    default:
      return <Home />
  }
}
