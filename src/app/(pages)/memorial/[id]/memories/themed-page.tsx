"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Heart, Play, Volume2, MessageCircle, Calendar, Plus, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface Memory {
  id: string
  type: "photo" | "video" | "text" | "audio"
  content: string
  caption: string
  author: {
    name: string
    avatar: string
    relationship: string
  }
  date: string
  likes: number
  comments: number
  thumbnail?: string
  duration?: string
}

// Sample memory data
const sampleMemories: Memory[] = [
  {
    id: "1",
    type: "photo",
    content: "/placeholder.svg?height=400&width=300",
    caption: "Louie's first day at the beach. He was so excited to feel the sand between his paws! 🏖️",
    author: { name: "Sarah M.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Owner" },
    date: "2025-06-10",
    likes: 12,
    comments: 3,
  },
  {
    id: "2",
    type: "video",
    content: "/placeholder.svg?height=500&width=400",
    caption: "Louie's favorite trick - he could sit and stay for treats like no other! Miss this good boy every day.",
    author: { name: "Mike R.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Friend" },
    date: "2025-06-09",
    likes: 18,
    comments: 7,
    duration: "0:45",
  },
  {
    id: "3",
    type: "text",
    content:
      "I'll never forget the way Louie would greet everyone at the door with his tail wagging so hard his whole body would wiggle. He had this incredible ability to make everyone feel like the most important person in the world. Even on my worst days, seeing his happy face would instantly lift my spirits.",
    caption: "",
    author: { name: "Emma L.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Neighbor" },
    date: "2025-06-08",
    likes: 25,
    comments: 12,
  },
  {
    id: "4",
    type: "photo",
    content: "/placeholder.svg?height=600&width=400",
    caption: "Christmas morning 2024. Louie was more excited about the wrapping paper than the presents! 🎄",
    author: { name: "David K.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Family" },
    date: "2025-06-07",
    likes: 31,
    comments: 8,
  },
  {
    id: "5",
    type: "audio",
    content: "",
    caption: "Recording of Louie's happy barks when we'd come home from work. He had the most joyful welcome bark!",
    author: { name: "Lisa P.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Friend" },
    date: "2025-06-06",
    likes: 14,
    comments: 5,
    duration: "1:23",
  },
  {
    id: "6",
    type: "photo",
    content: "/placeholder.svg?height=350&width=300",
    caption: "Louie's graduation from puppy training class. He was such a smart boy! 🎓",
    author: { name: "Jennifer W.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Trainer" },
    date: "2025-06-05",
    likes: 22,
    comments: 6,
  },
  {
    id: "7",
    type: "video",
    content: "/placeholder.svg?height=450&width=350",
    caption: "Louie playing fetch in the backyard. He never got tired of this game!",
    author: { name: "Tom H.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Uncle" },
    date: "2025-06-04",
    likes: 19,
    comments: 4,
    duration: "2:15",
  },
  {
    id: "8",
    type: "text",
    content:
      "Louie taught me what unconditional love really means. Every morning, he'd wake up with the same enthusiasm for life, ready for whatever adventure the day would bring. His spirit was infectious, and his loyalty was unwavering.",
    caption: "",
    author: { name: "Rachel S.", avatar: "/placeholder.svg?height=40&width=40", relationship: "Cousin" },
    date: "2025-06-03",
    likes: 28,
    comments: 15,
  },
]

export default function MemoryWallPage() {
  const [memories] = useState<Memory[]>(sampleMemories)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedFilter, setSelectedFilter] = useState("all")
  const [isLoading, setIsLoading] = useState(false)

  const filteredMemories = memories.filter((memory) => {
    const matchesSearch =
      memory.caption.toLowerCase().includes(searchTerm.toLowerCase()) ||
      memory.author.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = selectedFilter === "all" || memory.type === selectedFilter
    return matchesSearch && matchesFilter
  })

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  // const getCardHeight = (memory: Memory) => {
  //   switch (memory.type) {
  //     case "text":
  //       return memory.content.length > 200 ? "h-80" : "h-64"
  //     case "video":
  //       return "h-96"
  //     case "audio":
  //       return "h-48"
  //     default:
  //       return "h-80"
  //   }
  // }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Heart className="h-6 w-6 text-amber-500" />
            <span className="text-xl font-semibold">MemoryBook</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link href="#" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Features
            </Link>
            <Link href="#" className="text-sm font-medium hover:text-amber-500 transition-colors">
              How It Works
            </Link>
            <Link href="#" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Testimonials
            </Link>
            <Link href="#" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Pricing
            </Link>
            <Link href="#" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Contact
            </Link>
          </nav>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">Signed in as rileymahoney@gmail.com</span>
            <Button variant="outline" className="border-amber-500 text-amber-600 hover:bg-amber-50">
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Memorial Header */}
      <div className="relative">
        <div className="h-64 bg-gradient-to-r from-amber-200 via-orange-200 to-amber-300 overflow-hidden">
          <Image
            src="/placeholder.svg?height=256&width=1200"
            alt="Memorial header"
            width={1200}
            height={256}
            className="w-full h-full object-cover opacity-80"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
        <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2">
          <div className="w-24 h-24 rounded-full border-4 border-white overflow-hidden bg-white shadow-lg">
            <Image
              src="/placeholder.svg?height=96&width=96"
              alt="Louie Mahoney"
              width={96}
              height={96}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="container pt-16 pb-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Louie Mahoney</h1>
          <p className="text-muted-foreground mb-1">June 1, 2025 — June 10, 2025 • Church</p>
          <p className="text-lg italic text-amber-600">&quot;good boy&quot;</p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex justify-center mb-8">
          <div className="flex space-x-8 border-b">
            <Link href="/memorial/louie-mahoney" className="pb-2 text-muted-foreground hover:text-amber-600">
              Overview
            </Link>
            <Link
              href="/memorial/louie-mahoney/memory-wall"
              className="pb-2 border-b-2 border-amber-500 text-amber-600 font-medium"
            >
              Memory Wall
            </Link>
            <Link href="/memorial/louie-mahoney/share" className="pb-2 text-muted-foreground hover:text-amber-600">
              Share a Memory
            </Link>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search memories..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={selectedFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter("all")}
              className={selectedFilter === "all" ? "bg-amber-500 hover:bg-amber-600" : ""}
            >
              All
            </Button>
            <Button
              variant={selectedFilter === "photo" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter("photo")}
              className={selectedFilter === "photo" ? "bg-amber-500 hover:bg-amber-600" : ""}
            >
              Photos
            </Button>
            <Button
              variant={selectedFilter === "video" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter("video")}
              className={selectedFilter === "video" ? "bg-amber-500 hover:bg-amber-600" : ""}
            >
              Videos
            </Button>
            <Button
              variant={selectedFilter === "text" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter("text")}
              className={selectedFilter === "text" ? "bg-amber-500 hover:bg-amber-600" : ""}
            >
              Stories
            </Button>
            <Button
              variant={selectedFilter === "audio" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter("audio")}
              className={selectedFilter === "audio" ? "bg-amber-500 hover:bg-amber-600" : ""}
            >
              Audio
            </Button>
          </div>
          <Link href="/memorial/louie-mahoney/share">
            <Button className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Memory
            </Button>
          </Link>
        </div>

        {/* Memory Feed */}
        <div className="columns-1 md:columns-2 lg:columns-3 xl:columns-4 gap-6 space-y-6">
          {filteredMemories.map((memory) => (
            <Card
              key={memory.id}
              className="break-inside-avoid mb-6 border-none shadow-lg bg-white/90 backdrop-blur hover:shadow-xl transition-all duration-300 hover:-translate-y-1 group"
            >
              <CardContent className="p-0">
                {/* Media Content */}
                {memory.type === "photo" && (
                  <div className="relative overflow-hidden rounded-t-lg">
                    <Image
                      src={memory.content || "/placeholder.svg"}
                      alt="Memory photo"
                      width={400}
                      height={300}
                      className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                )}

                {memory.type === "video" && (
                  <div className="relative overflow-hidden rounded-t-lg bg-gray-900 aspect-video">
                    <Image
                      src={memory.content || "/placeholder.svg"}
                      alt="Video thumbnail"
                      width={400}
                      height={225}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-all duration-300 cursor-pointer">
                        <Play className="h-6 w-6 ml-1" />
                      </div>
                    </div>
                    {memory.duration && (
                      <Badge className="absolute bottom-2 right-2 bg-black/70 text-white">{memory.duration}</Badge>
                    )}
                  </div>
                )}

                {memory.type === "audio" && (
                  <div className="p-6 bg-gradient-to-br from-amber-100 to-orange-100 rounded-t-lg">
                    <div className="flex items-center justify-center mb-4">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 cursor-pointer">
                        <Volume2 className="h-6 w-6 text-white" />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-gray-900 mb-1">Audio Memory</p>
                      {memory.duration && <Badge variant="secondary">{memory.duration}</Badge>}
                    </div>
                  </div>
                )}

                {memory.type === "text" && (
                  <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 rounded-t-lg">
                    <div className="flex items-center justify-center mb-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 flex items-center justify-center">
                        <MessageCircle className="h-5 w-5 text-white" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Content */}
                <div className="p-4">
                  {memory.type === "text" && (
                    <p className="text-gray-700 mb-4 leading-relaxed">
                      {memory.content.length > 200 ? `${memory.content.substring(0, 200)}...` : memory.content}
                    </p>
                  )}

                  {memory.caption && <p className="text-gray-700 mb-4 leading-relaxed">{memory.caption}</p>}

                  {/* Author Info */}
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={memory.author.avatar || "/placeholder.svg"} />
                      <AvatarFallback>{memory.author.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium text-sm text-gray-900">{memory.author.name}</p>
                      <p className="text-xs text-muted-foreground">{memory.author.relationship}</p>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(memory.date)}
                    </div>
                  </div>

                  {/* Engagement */}
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <button className="flex items-center gap-1 hover:text-amber-600 transition-colors">
                        <Heart className="h-4 w-4" />
                        {memory.likes}
                      </button>
                      <button className="flex items-center gap-1 hover:text-amber-600 transition-colors">
                        <MessageCircle className="h-4 w-4" />
                        {memory.comments}
                      </button>
                    </div>
                    <Button size="sm" variant="ghost" className="text-amber-600 hover:text-amber-700 hover:bg-amber-50">
                      View
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Load More */}
        {!isLoading && (
          <div className="text-center mt-12">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsLoading(true)}
              className="border-amber-500 text-amber-600 hover:bg-amber-50"
            >
              Load More Memories
            </Button>
          </div>
        )}

        {isLoading && (
          <div className="text-center mt-12">
            <div className="inline-flex items-center gap-2 text-muted-foreground">
              <div className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
              Loading more memories...
            </div>
          </div>
        )}
      </div>

      {/* Background Decoration */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl"></div>
      </div>
    </div>
  )
}
