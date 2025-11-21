export interface Tender {
  id: string
  name: string
  publishedDate: string
  closingDate: string
  organization: string
  description: string
  estimateValue: string
  tyceMatch: number
}

export const MOCK_TENDERS: Tender[] = [
  {
    id: "1",
    name: "2025-485P Construction Management Services for a New Youth Shelter in Mississauga, Ontario",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Mississauga",
    description:
      "As Service Manager of Mississauga’s affordable housing system, the City of Mississauga oversees the development of new community housing, housing that is not provided by the private sector. Since 2019, the Mississauga Community Housing Development Program (MCHDP) includes service level/target of 12 projects or 1,444 new units/beds over the next 10 years.",
    estimateValue: "$20,000,000 - $25,000,000",
    tyceMatch: 94,
  },
  {
    id: "2",
    name: "PRC005203 - Construction Services for Rehabilitation of Former Erindale Dam Wall",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Mississauga",
    description:
      "The City of Mississauga is seeking construction services for the rehabilitation of the Former Erindale Dam Wall structure.",
    estimateValue: "$1,000,000 - $1,500,000",
    tyceMatch: 89,
  },
  {
    id: "3",
    name: "RFP-13-25 - Construction - Curtis Creek Channel Improvements",
    publishedDate: "Oct 22, 2025",
    closingDate: "Nov 20, 2025",
    organization: "City Of Peterborough",
    description:
      "The City of Peterborough is seeking qualified contractors to provide construction services for Curtis Creek Channel Improvements project.",
    estimateValue: "$500,000 - $750,000",
    tyceMatch: 86,
  },
  {
    id: "4",
    name: "O 25-02 - Thornton Road Reconstruction",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Oshawa",
    description:
      "The City of Oshawa is seeking contractors for the Thornton Road reconstruction project including roadway and infrastructure upgrades.",
    estimateValue: "$800,000 - $1,200,000",
    tyceMatch: 83,
  },
  {
    id: "5",
    name: "NPP-2025-02 - DDSB Notice of Planned Procurements - New School Construction",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "Durham District School Board",
    description:
      "Durham District School Board announces planned procurements for new school construction projects in the region.",
    estimateValue: "$5,000,000 - $10,000,000",
    tyceMatch: 81,
  },
  {
    id: "6",
    name: "1220-2025-3781 - RFP 1220-2025-3781 - Gilmour Park Construction",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Abbotsford",
    description:
      "The City of Abbotsford is seeking proposals for construction services related to the Gilmour Park facility improvements.",
    estimateValue: "$300,000 - $500,000",
    tyceMatch: 76,
  },
  {
    id: "7",
    name: "RFQ-28-2025 - Construction of a New Training Trench at the Fire Training Campus",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "Town of Oakville",
    description:
      "The Town of Oakville is requesting qualifications for construction of a new training trench at the Fire Training Campus facility.",
    estimateValue: "$200,000 - $400,000",
    tyceMatch: 79,
  },
  {
    id: "8",
    name: "RFPQ-CA-2025-10-052 - Construction Services for Natural Heritage Projects",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "Lake Simcoe Region Conservation Authority",
    description:
      "Lake Simcoe Region Conservation Authority is requesting proposals for construction services related to natural heritage projects.",
    estimateValue: "$400,000 - $600,000",
    tyceMatch: 74,
  },
  {
    id: "9",
    name: "RFP-2025-INF-008 - Toronto Transit Hub Renovation",
    publishedDate: "Nov 05, 2025",
    closingDate: "Nov 25, 2025",
    organization: "City of Toronto",
    description:
      "The City of Toronto is seeking construction contractors for the renovation and modernization of a major transit hub facility in downtown Toronto.",
    estimateValue: "$2,500,000 - $3,500,000",
    tyceMatch: 71,
  },
  {
    id: "10",
    name: "CON-2025-045 - Municipal Building Accessibility Upgrades",
    publishedDate: "Nov 07, 2025",
    closingDate: "Nov 29, 2025",
    organization: "City of Hamilton",
    description:
      "The City of Hamilton requires construction services for accessibility upgrades to multiple municipal buildings to meet AODA compliance standards.",
    estimateValue: "$600,000 - $900,000",
    tyceMatch: 68,
  },
  {
    id: "11",
    name: "RFQ-2025-PWC-112 - Bridge Rehabilitation and Repair Works",
    publishedDate: "Nov 08, 2025",
    closingDate: "Dec 02, 2025",
    organization: "Regional Municipality of York",
    description:
      "York Region is requesting qualifications from contractors experienced in bridge rehabilitation and structural repair for multiple bridges across the region.",
    estimateValue: "$1,500,000 - $2,000,000",
    tyceMatch: 65,
  },
  {
    id: "12",
    name: "MGCS-2025-CON-034 - Ontario Government Building Retrofit",
    publishedDate: "Nov 04, 2025",
    closingDate: "Nov 26, 2025",
    organization: "Ontario Ministry of Government and Consumer Services",
    description:
      "The Ontario Government is seeking contractors to retrofit and upgrade a government office building in Ottawa with energy-efficient systems and modern amenities.",
    estimateValue: "$3,000,000 - $4,000,000",
    tyceMatch: 62,
  },
  {
    id: "13",
    name: "TDSB-2025-FAC-019 - School Gymnasium Renovation Project",
    publishedDate: "Nov 08, 2025",
    closingDate: "Nov 30, 2025",
    organization: "Toronto District School Board",
    description:
      "TDSB is seeking construction services for the complete renovation of gymnasium facilities at three high schools in the Toronto area.",
    estimateValue: "$1,200,000 - $1,800,000",
    tyceMatch: 58,
  },
  {
    id: "14",
    name: "RFP-2025-PARK-021 - Waterfront Park Development",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Toronto",
    description:
      "The City of Toronto is seeking contractors for the development of a new waterfront park including pathways, landscaping, and recreational facilities.",
    estimateValue: "$4,000,000 - $5,500,000",
    tyceMatch: 54,
  },
  {
    id: "15",
    name: "MOT-2025-HWY-067 - Highway Resurfacing and Line Painting",
    publishedDate: "Nov 07, 2025",
    closingDate: "Dec 01, 2025",
    organization: "Ontario Ministry of Transportation",
    description:
      "The Ministry of Transportation requires contractors for highway resurfacing and line painting services on Highway 401 between Toronto and Kingston.",
    estimateValue: "$2,000,000 - $3,000,000",
    tyceMatch: 47,
  },
  {
    id: "16",
    name: "RFQ-2025-WTR-088 - Water Treatment Facility Upgrades",
    publishedDate: "Nov 05, 2025",
    closingDate: "Nov 27, 2025",
    organization: "Region of Peel",
    description:
      "Region of Peel is requesting qualifications for contractors to perform upgrades and maintenance on water treatment facilities across the region.",
    estimateValue: "$1,800,000 - $2,500,000",
    tyceMatch: 43,
  },
  {
    id: "17",
    name: "FIRE-2025-STN-012 - Fire Station Construction",
    publishedDate: "Nov 08, 2025",
    closingDate: "Dec 05, 2025",
    organization: "City of Brampton",
    description:
      "The City of Brampton is seeking contractors for the construction of a new fire station facility in the northwest area of the city.",
    estimateValue: "$6,000,000 - $8,000,000",
    tyceMatch: 39,
  },
  {
    id: "18",
    name: "LIB-2025-INT-006 - Library Interior Design and Renovation",
    publishedDate: "Nov 07, 2025",
    closingDate: "Nov 29, 2025",
    organization: "Ottawa Public Library",
    description:
      "Ottawa Public Library is seeking proposals for interior design and renovation services for the main branch library building.",
    estimateValue: "$400,000 - $700,000",
    tyceMatch: 34,
  },
  {
    id: "19",
    name: "REC-2025-AQC-015 - Community Centre Aquatic Facility Construction",
    publishedDate: "Nov 06, 2025",
    closingDate: "Nov 28, 2025",
    organization: "City of Markham",
    description:
      "The City of Markham is requesting proposals for the construction of a new aquatic facility within an existing community centre complex.",
    estimateValue: "$3,500,000 - $5,000,000",
    tyceMatch: 28,
  },
  {
    id: "20",
    name: "RFP-2025-LND-041 - Landscape Architecture Services for Public Spaces",
    publishedDate: "Nov 08, 2025",
    closingDate: "Dec 03, 2025",
    organization: "City of Burlington",
    description:
      "The City of Burlington requires landscape architecture and design services for the redevelopment of several public spaces and parks throughout the city.",
    estimateValue: "$250,000 - $450,000",
    tyceMatch: 22,
  },
]
