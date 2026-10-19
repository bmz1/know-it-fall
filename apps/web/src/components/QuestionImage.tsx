import { cn } from "@/lib/utils"

/** A question's picture, served from R2 by the Worker. */
export const QuestionImage = ({ image, className }: { image: string; className?: string }) => (
  <img src={`/api/images/${image}`} alt="" className={cn("rounded-2xl bg-black/20 object-contain", className)} />
)
