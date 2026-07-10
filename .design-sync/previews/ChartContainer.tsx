import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const data = [
  { month: "Jan", revenue: 4200 },
  { month: "Feb", revenue: 3100 },
  { month: "Mar", revenue: 5300 },
  { month: "Apr", revenue: 4800 },
  { month: "May", revenue: 6100 },
]

const config = {
  revenue: {
    label: "Revenue (ZAR)",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

export function MonthlyRevenue() {
  return (
    <ChartContainer config={config} className="h-48 w-96">
      <BarChart data={data}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
      </BarChart>
    </ChartContainer>
  )
}
