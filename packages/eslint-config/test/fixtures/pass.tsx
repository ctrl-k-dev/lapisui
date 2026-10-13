import { Button, Card, CardContent, Skeleton, TableCell } from "@ctrl-k/lapis"

export function Pass() {
  return (
    <div className="flex flex-col gap-4 bg-background text-muted-foreground">
      <Button size="lg" className="mt-4 w-full" render={<a href="/" />}>
        Save
      </Button>
      <Card className="w-80">
        <CardContent className="gap-3">
          <Skeleton className="size-10 rounded-full" />
          <TableCell className="text-right font-mono tabular-nums">42</TableCell>
        </CardContent>
      </Card>
      <p className="text-sm text-foreground">Saved</p>
    </div>
  )
}

export const prose = "Prefer gap over space-y-4 and tokens over dark:bg-zinc-900."
