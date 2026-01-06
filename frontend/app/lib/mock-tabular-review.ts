export interface ProjectDocument {
  name: string
  category: "Estimations" | "Actuals" | "Other"
  source?: string
}

export interface ProjectSummary {
  description: string
  completionDate: string
  totalSquareFootage: string
  totalPriceEstimated: string
  marginEstimated: string
  actualPrice: string
  actualMargin: string
  priceVariance: string
  marginVariance: string
}

export interface ProjectEstimations {
  source: string
  date: string
  estimatedPrice: string
  estimatedCost: string
  projectMargin: string
  laborCost: string
  equipmentCost: string
  billOfMaterials: string
  pricePerSquareFoot: string
}

export interface ProjectActuals {
  source: string
  date: string
  revenue: string
  revenueVariance: string
  totalCost: string
  totalCostVariance: string
  grossProfit: string
  grossProfitVariance: string
  grossMargin: string
  grossMarginVariance: string
}

export interface TabularProject {
  id: string
  projectName: string
  projectId: string
  projectType: string[]
  contractDocument: string
  startDate: string
  endDate: string
  totalPrice: string
  totalSquareFootage: string
  totalLabourHours: string
  documents: ProjectDocument[]
  summary: ProjectSummary
  estimations: ProjectEstimations
  actuals: ProjectActuals
}

const createMockExpandedData = (
  id: string,
  projectName: string,
): Pick<TabularProject, "documents" | "summary" | "estimations" | "actuals"> => ({
  documents: [
    { name: "Estimations", category: "Estimations", source: "Accubid" },
    { name: "Pricing.pdf", category: "Other" },
    { name: "Actuals", category: "Actuals", source: "Sage" },
    { name: "Receipt.pdf", category: "Other" },
  ],
  summary: {
    description: `Construction of ${projectName} including core & shell, electrical/mechanical infrastructure, and commissioning.`,
    completionDate: "November 30, 2023",
    totalSquareFootage: "385,000 sq ft",
    totalPriceEstimated: "$182,000,000",
    marginEstimated: "18.5%",
    actualPrice: "$198,200,000",
    actualMargin: "14.2%",
    priceVariance: "+8.9%",
    marginVariance: "-23.2%",
  },
  estimations: {
    source: "Accubid",
    date: "March 14, 2022",
    estimatedPrice: "$182,000,000",
    estimatedCost: "$148,300,000",
    projectMargin: "18.5%",
    laborCost: "$52,000,000",
    equipmentCost: "$40,500,000",
    billOfMaterials: "$62,500,000",
    pricePerSquareFoot: "$473",
  },
  actuals: {
    source: "Sage",
    date: "November 30, 2023",
    revenue: "$198,200,000",
    revenueVariance: "+8.9%",
    totalCost: "$170,100,000",
    totalCostVariance: "+14.7%",
    grossProfit: "$28,100,000",
    grossProfitVariance: "-5.6",
    grossMargin: "14.2%",
    grossMarginVariance: "-23.2%",
  },
})

export const MOCK_TABULAR_PROJECTS: TabularProject[] = [
  {
    id: "1",
    projectName: "Data Center Data Hall N",
    projectId: "01234",
    projectType: ["Data Center", "Electrical", "Hyperscaler"],
    contractDocument: "contract.pdf",
    startDate: "February 12, 2024",
    endDate: "March 15, 2027",
    totalPrice: "$80,000,000",
    totalSquareFootage: "135,000 sq ft",
    totalLabourHours: "540 hours",
    ...createMockExpandedData("1", "Data Center Data Hall N"),
  },
  {
    id: "2",
    projectName: "Mass Timber School",
    projectId: "51235",
    projectType: ["Mass Timber", "Public"],
    contractDocument: "contract.pdf",
    startDate: "April 24, 2024",
    endDate: "September 15, 2025",
    totalPrice: "$30,000,000",
    totalSquareFootage: "43,000 sq ft",
    totalLabourHours: "213 hours",
    ...createMockExpandedData("2", "Mass Timber School"),
  },
  {
    id: "3",
    projectName: "City of Winnipeg - Police Station",
    projectId: "99873",
    projectType: ["Public"],
    contractDocument: "contract.pdf",
    startDate: "October 03, 2023",
    endDate: "November 15, 2025",
    totalPrice: "$90,000,000",
    totalSquareFootage: "110,000 sq ft",
    totalLabourHours: "300 hours",
    ...createMockExpandedData("3", "City of Winnipeg - Police Station"),
  },
  {
    id: "4",
    projectName: "Mills Hospital Redevelopment Project",
    projectId: "34522",
    projectType: ["Public"],
    contractDocument: "contract.pdf",
    startDate: "November 12, 2023",
    endDate: "March 15, 2026",
    totalPrice: "$80,000,000",
    totalSquareFootage: "800,000 sq ft",
    totalLabourHours: "560 hours",
    ...createMockExpandedData("4", "Mills Hospital Redevelopment Project"),
  },
  {
    id: "5",
    projectName: "Tribune Building Project",
    projectId: "44543",
    projectType: ["Heritage", "Mass Timber"],
    contractDocument: "contract.pdf",
    startDate: "October 11, 2023",
    endDate: "October 25, 2024",
    totalPrice: "$11,000,000",
    totalSquareFootage: "45,000 sq ft",
    totalLabourHours: "214 hours",
    ...createMockExpandedData("5", "Tribune Building Project"),
  },
  {
    id: "6",
    projectName: "Rideau Lakes Portland Community",
    projectId: "11232",
    projectType: ["Public"],
    contractDocument: "contract.pdf",
    startDate: "January 21, 2024",
    endDate: "July 2, 2025",
    totalPrice: "$17,450,000",
    totalSquareFootage: "24,500 sq ft",
    totalLabourHours: "368 hours",
    ...createMockExpandedData("6", "Rideau Lakes Portland Community"),
  },
  {
    id: "7",
    projectName: "Canadian Center MRI Centre Addition",
    projectId: "11232",
    projectType: ["Health Care"],
    contractDocument: "contract.pdf",
    startDate: "March 09, 2024",
    endDate: "November 28, 2025",
    totalPrice: "$28,900,000",
    totalSquareFootage: "31,200 sq ft",
    totalLabourHours: "480 hours",
    ...createMockExpandedData("7", "Canadian Center MRI Centre Addition"),
  },
  {
    id: "8",
    projectName: "Swift Campus Gymnasium Design Build",
    projectId: "33248",
    projectType: ["Public", "Low Carbon"],
    contractDocument: "contract.pdf",
    startDate: "August 10, 2024",
    endDate: "January 9, 2026",
    totalPrice: "$53,800,000",
    totalSquareFootage: "38,750 sq ft",
    totalLabourHours: "527 hours",
    ...createMockExpandedData("8", "Swift Campus Gymnasium Design Build"),
  },
  {
    id: "9",
    projectName: "Brampton Center Revitalization",
    projectId: "00987",
    projectType: ["Public", "Mass Timber"],
    contractDocument: "contract.pdf",
    startDate: "May 30, 2024",
    endDate: "April 21, 2026",
    totalPrice: "$67,750,000",
    totalSquareFootage: "45,900 sq ft",
    totalLabourHours: "333 hours",
    ...createMockExpandedData("9", "Brampton Center Revitalization"),
  },
  {
    id: "10",
    projectName: "Hyperscaler Data Center",
    projectId: "21232",
    projectType: ["Public"],
    contractDocument: "contract.pdf",
    startDate: "March 14, 2022",
    endDate: "November 30, 2023",
    totalPrice: "$182,000,000",
    totalSquareFootage: "385,000 sq ft",
    totalLabourHours: "612,000 hours",
    ...createMockExpandedData("10", "Hyperscaler Data Center"),
  },
  {
    id: "11",
    projectName: "St. Michaels Hospital Redevelopment Project",
    projectId: "11236",
    projectType: ["Health Care"],
    contractDocument: "contract.pdf",
    startDate: "April 25, 2024",
    endDate: "December 3, 2026",
    totalPrice: "$89,325,000",
    totalSquareFootage: "59,800 sq ft",
    totalLabourHours: "587 hours",
    ...createMockExpandedData("11", "St. Michaels Hospital Redevelopment Project"),
  },
  {
    id: "12",
    projectName: "Railway Mile Bridge Replacement",
    projectId: "87665",
    projectType: ["Transportation", "Public", "Roads"],
    contractDocument: "contract.pdf",
    startDate: "March 16, 2024",
    endDate: "February 18, 2027",
    totalPrice: "$226,300,000",
    totalSquareFootage: "128,800 sq ft",
    totalLabourHours: "632 hours",
    ...createMockExpandedData("12", "Railway Mile Bridge Replacement"),
  },
  {
    id: "13",
    projectName: "Infrastructure Blueprint Development",
    projectId: "09876",
    projectType: ["Infrastructure", "Electrical"],
    contractDocument: "contract.pdf",
    startDate: "September 07, 2024",
    endDate: "May 6, 2027",
    totalPrice: "$176,450,000",
    totalSquareFootage: "152,300 sq ft",
    totalLabourHours: "579 hours",
    ...createMockExpandedData("13", "Infrastructure Blueprint Development"),
  },
  {
    id: "14",
    projectName: "Waterfront Wayside Infrastructure",
    projectId: "55432",
    projectType: ["Infrastructure", "Preconstruction"],
    contractDocument: "contract.pdf",
    startDate: "April 23, 2024",
    endDate: "September 27, 2027",
    totalPrice: "$155,800,000",
    totalSquareFootage: "144,900 sq ft",
    totalLabourHours: "508 hours",
    ...createMockExpandedData("14", "Waterfront Wayside Infrastructure"),
  },
  {
    id: "15",
    projectName: "College Health and Wellness Centre",
    projectId: "11231",
    projectType: ["Public"],
    contractDocument: "contract.pdf",
    startDate: "February 27, 2024",
    endDate: "June 11, 2025",
    totalPrice: "$35,600,000",
    totalSquareFootage: "67,250 sq ft",
    totalLabourHours: "439 hours",
    ...createMockExpandedData("15", "College Health and Wellness Centre"),
  },
  {
    id: "16",
    projectName: "Gateway Casino Renovations",
    projectId: "98732",
    projectType: ["Renovations", "Private"],
    contractDocument: "contract.pdf",
    startDate: "January 04, 2024",
    endDate: "October 8, 2026",
    totalPrice: "$221,750,000",
    totalSquareFootage: "166,400 sq ft",
    totalLabourHours: "387 hours",
    ...createMockExpandedData("16", "Gateway Casino Renovations"),
  },
  {
    id: "17",
    projectName: "Sheraton Hotel Renovations",
    projectId: "00987",
    projectType: ["Renovations", "Hospitality"],
    contractDocument: "contract.pdf",
    startDate: "December 02, 2024",
    endDate: "March 30, 2027",
    totalPrice: "$189,800,000",
    totalSquareFootage: "198,800 sq ft",
    totalLabourHours: "474 hours",
    ...createMockExpandedData("17", "Sheraton Hotel Renovations"),
  },
  {
    id: "18",
    projectName: "21 Atlantic Avenue Commercial Building",
    projectId: "44534",
    projectType: ["Commercial", "Vertical"],
    contractDocument: "contract.pdf",
    startDate: "September 22, 2024",
    endDate: "July 19, 2028",
    totalPrice: "$74,600,000",
    totalSquareFootage: "166,400 sq ft",
    totalLabourHours: "240 hours",
    ...createMockExpandedData("18", "21 Atlantic Avenue Commercial Building"),
  },
  {
    id: "19",
    projectName: "Bayside Office Buildings",
    projectId: "76566",
    projectType: ["Offices", "Commercial"],
    contractDocument: "contract.pdf",
    startDate: "October 17, 2024",
    endDate: "January 5, 2028",
    totalPrice: "$41,275,000",
    totalSquareFootage: "104,900 sq ft",
    totalLabourHours: "492 hours",
    ...createMockExpandedData("19", "Bayside Office Buildings"),
  },
  {
    id: "20",
    projectName: "Chicago Library Renovation",
    projectId: "99876",
    projectType: ["Public", "Renovations"],
    contractDocument: "contract.pdf",
    startDate: "August 31, 2024",
    endDate: "February 26, 2026",
    totalPrice: "$28,900,000",
    totalSquareFootage: "82,150 sq ft",
    totalLabourHours: "351 hours",
    ...createMockExpandedData("20", "Chicago Library Renovation"),
  },
  {
    id: "21",
    projectName: "Metro Toronto Convention Expansions",
    projectId: "55654",
    projectType: ["Public", "Renovations"],
    contractDocument: "contract.pdf",
    startDate: "November 04, 2024",
    endDate: "October 21, 2028",
    totalPrice: "$74,600,000",
    totalSquareFootage: "67,250 sq ft",
    totalLabourHours: "298 hours",
    ...createMockExpandedData("21", "Metro Toronto Convention Expansions"),
  },
  {
    id: "22",
    projectName: "Broadcasting Center",
    projectId: "88765",
    projectType: ["Landmark", "Offices"],
    contractDocument: "contract.pdf",
    startDate: "February 22, 2024",
    endDate: "March 8, 2026",
    totalPrice: "$118,450,000",
    totalSquareFootage: "45,900 sq ft",
    totalLabourHours: "421 hours",
    ...createMockExpandedData("22", "Broadcasting Center"),
  },
]
