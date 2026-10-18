import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useEffect, useState } from "react"

/** A number input that keeps half-typed text ("-", "") locally and only reports real numbers. */
export const NumberField = ({
  value,
  onChange,
  label,
  className,
}: {
  value: number
  onChange: (n: number) => void
  label: string
  className?: string
}) => {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    if (Number(text) !== value) setText(String(value))
    // Only resync when the value changes from outside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const valid = text.trim() !== "" && Number.isFinite(Number(text))
  return (
    <Input
      inputMode="decimal"
      aria-label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = Number(e.target.value)
        if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange(n)
      }}
      className={cn("tabular-nums", !valid && "border-destructive", className)}
    />
  )
}
