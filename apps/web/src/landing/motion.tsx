import { cn } from "@/lib/utils"
import { useEffect, useRef, useState, type ReactNode } from "react"

export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches

/** Whether the element is on screen; demos only run while someone can see them. */
export const useInView = <E extends Element>(options: { once?: boolean; margin?: string } = {}) => {
  const ref = useRef<E>(null)
  const [inView, setInView] = useState(false)
  const { once = false, margin = "0px" } = options
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = !!entry?.isIntersecting
        setInView(visible)
        if (visible && once) io.disconnect()
      },
      { rootMargin: margin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [once, margin])
  return [ref, inView] as const
}

/** Fades and lifts its children in the first time they scroll into view. */
export const Reveal = ({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) => {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, margin: "0px 0px -10% 0px" })
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn(
        "transition-[opacity,translate] duration-700 ease-out motion-reduce:transition-none",
        inView ? "translate-y-0 opacity-100" : "motion-safe:translate-y-6 motion-safe:opacity-0",
        className,
      )}
    >
      {children}
    </div>
  )
}
