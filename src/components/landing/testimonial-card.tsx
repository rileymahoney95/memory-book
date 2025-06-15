import { Card, CardContent } from "@/components/ui/card"
import { Quote } from "lucide-react"

interface TestimonialCardProps {
  quote: string
  author: string
  location: string
}

export default function TestimonialCard({ quote, author, location }: TestimonialCardProps) {
  return (
    <Card className="border-none shadow-lg">
      <CardContent className="pt-6">
        <Quote className="h-8 w-8 text-amber-300 mb-4" />
        <p className="mb-4 italic">{quote}</p>
        <div>
          <p className="font-semibold">{author}</p>
          <p className="text-sm text-muted-foreground">{location}</p>
        </div>
      </CardContent>
    </Card>
  )
}
