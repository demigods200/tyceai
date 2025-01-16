import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

const demoProjects = [
  {
    title: "App Development",
    deals: 6,
    revenue: "$1M",
    industry: "Banking",
  },
  {
    title: "ERP",
    deals: 10,
    revenue: "$5M",
    industry: "Banking",
  },
  {
    title: "AI POCs",
    deals: 7,
    revenue: "$500K",
    industry: "Industrial",
  },
]

export function SimilarProjects() {
  return (
    <div className="mt-20">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Top deals this quarter</h3>
        <Button variant="ghost" size="icon">
          <span className="sr-only">Expand section</span>
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M4 6L7.5 9L11 6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {demoProjects.map((deal) => (
          <Card
            key={deal.title}
            className="cursor-pointer hover:bg-accent/50 hover:shadow-lg transform hover:scale-[1.02] transition-all duration-200">
            <CardContent className="p-4">
              <h4 className="font-medium">{deal.title}</h4>
              <div className="mt-2 flex justify-between">
                <div>
                  <div className="text-2xl font-bold">{deal.deals}</div>
                  <div className="text-sm text-muted-foreground">Deals</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold">{deal.revenue}</div>
                  <div className="text-sm text-muted-foreground">Revenue</div>
                </div>
              </div>
              <div className="mt-4">
                <span className="rounded-full bg-secondary px-2 py-1 text-md">{deal.industry}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
