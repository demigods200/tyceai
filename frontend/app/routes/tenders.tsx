import { useMemo, useState } from "react"
import { IconChevronDown, IconChevronUp, IconFilter, IconSearch } from "@tabler/icons-react"
import { useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { MOCK_TENDERS } from "@/lib/mock-tenders"
import type { Route } from "./+types/tenders"

const DEFAULT_CRITERIA = `Type: Municipal and government infrastructure projects, facility renovations, construction services
Value: $500,000 - $10,000,000
Keywords: construction, renovation, building, infrastructure, facility, municipal
Location: Greater Toronto Area and Southern Ontario
Company Profile: Eastern Construction - General contractor specializing in municipal infrastructure, institutional buildings, and commercial construction projects across Ontario`

export default function Tenders(_props: Route.ComponentProps) {
  const [expandedId, setExpandedId] = useState<string>("")
  const [searchQuery, setSearchQuery] = useState("")
  const [displayCount, setDisplayCount] = useState(10)
  const [filterCriteria, setFilterCriteria] = useState(DEFAULT_CRITERIA)
  const navigate = useNavigate()

  const isTendersEnabled = typeof window !== "undefined" && localStorage.getItem("tenders_feature_flag") === "true"

  const sortedTenders = useMemo(() => {
    return [...MOCK_TENDERS].sort((a, b) => b.tyceMatch - a.tyceMatch)
  }, [])

  const displayedTenders = sortedTenders.slice(0, displayCount)
  const hasMore = displayCount < sortedTenders.length

  const toggleExpanded = (id: string) => {
    setExpandedId(expandedId === id ? "" : id)
  }

  const isHighMatch = (tyceMatch: number) => {
    return tyceMatch > 80
  }

  const showMore = () => {
    setDisplayCount((prev) => Math.min(prev + 10, sortedTenders.length))
  }

  if (!isTendersEnabled) {
    return (
      <div className="h-full flex items-center justify-center bg-white">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold mb-4">This page does not exist.</h1>
          <Button onClick={() => navigate("/")} variant="primary">
            Go to Home
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-8 py-6">
        <h1 className="text-3xl font-semibold mb-6">Tenders</h1>

        <div className="relative mb-6">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 size-5" />
          <Input
            type="text"
            placeholder="Search tenders"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11"
          />
        </div>

        <div className="flex gap-4 items-center">
          <div className="flex gap-2 items-center">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-full h-9 w-9 border-gray-300">
                  <IconFilter className="size-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Tyce qualification preferences</DialogTitle>
                  <DialogDescription>
                    Set Tyce qualification preferences to search for most relevant tenders.
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Textarea
                    id="criteria"
                    value={filterCriteria}
                    onChange={(e) => setFilterCriteria(e.target.value)}
                    className="px-3 py-2 min-h-[10lh] max-h-[25lh] overflow-scroll min-w-full text-sm text-black prose"
                    placeholder="Enter your tender matching criteria..."
                  />
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="secondary">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="primary">Save</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="rounded-full bg-white border-gray-300 h-9 px-4">
                  Tyce top matches
                  <IconChevronDown className="ml-1 size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem>Tyce top matches</DropdownMenuItem>
                <DropdownMenuItem>Most recent</DropdownMenuItem>
                <DropdownMenuItem>Passed</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Button variant="outline" className="rounded-full bg-white border-gray-300 text-gray-600 h-9 px-4">
            Not pursued
          </Button>
          <Button variant="outline" className="rounded-full bg-white border-gray-300 text-gray-600 h-9 px-4">
            Responding (5)
          </Button>
          <Button variant="outline" className="rounded-full bg-white border-gray-300 text-gray-600 h-9 px-4">
            Submitted
            <IconChevronDown className="ml-1 size-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="px-8 py-4">
          <div className="bg-white rounded-lg border border-gray-200">
            <div className="grid grid-cols-[3fr_1.5fr_1.5fr_2fr_50px] gap-4 px-6 py-3 border-b border-gray-200 bg-gray-50 font-medium text-sm text-gray-700">
              <div>Name</div>
              <div>Published date</div>
              <div>Closing date</div>
              <div>Organization</div>
              <div></div>
            </div>

            {displayedTenders.map((tender) => (
              <div key={tender.id} className="border-b border-gray-200 last:border-b-0">
                <div
                  className="grid grid-cols-[3fr_1.5fr_1.5fr_2fr_50px] gap-4 pr-4 items-center cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => toggleExpanded(tender.id)}>
                  <div className="flex items-center gap-3">
                    {isHighMatch(tender.tyceMatch) ? (
                      <div className="w-4 h-20 bg-primary flex-shrink-0" />
                    ) : (
                      <div className="w-4 h-20 flex-shrink-0" />
                    )}
                    <div className="font-medium text-sm">{tender.name}</div>
                  </div>
                  <div className="text-sm text-gray-600">{tender.publishedDate}</div>
                  <div className="text-sm text-gray-600">{tender.closingDate}</div>
                  <div className="text-sm text-gray-600">{tender.organization}</div>
                  <div className="flex justify-center">
                    {expandedId === tender.id ? (
                      <IconChevronUp className="size-5 text-gray-400" />
                    ) : (
                      <IconChevronDown className="size-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {expandedId === tender.id && (
                  <div className="px-6 pb-6 pt-4 bg-gray-50">
                    <div className="grid grid-cols-[2fr_1fr_1fr] gap-8 mb-6">
                      <div>
                        <div className="text-sm font-bold text-gray-700 mb-2">Description</div>
                        <div className="text-sm text-gray-600">{tender.description}</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-700 mb-2">Estimated value</div>
                        <div className="text-sm text-gray-600">{tender.estimateValue}</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-700 mb-2">Tyce qualification match</div>
                        <div className="text-xl font-semibold text-primary">{tender.tyceMatch}%</div>
                      </div>
                    </div>

                    <div className="flex gap-3 justify-end">
                      <Button variant="outline" className="h-10 px-6">
                        Pass
                      </Button>
                      <Button
                        className="h-10 px-6 bg-primary hover:bg-[#0137C1]"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`/files/${encodeURIComponent(tender.organization)}`)
                        }}>
                        Respond
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center py-6">
              <Button variant="outline" onClick={showMore} className="px-8">
                See more
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
