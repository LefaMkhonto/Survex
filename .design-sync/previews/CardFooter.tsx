import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function InCard() {
  return (
    <Card className="w-72">
      <CardHeader>
        <CardTitle>Milestone 2 of 3</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Funds held in escrow.</p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm">
          Dispute
        </Button>
        <Button size="sm">Release funds</Button>
      </CardFooter>
    </Card>
  )
}
