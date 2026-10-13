import { SearchIcon } from "lucide-react"
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsTrigger,
} from "@ctrl-k/lapis"

export function Filters({ saving }: { saving: boolean }) {
  return (
    <Tabs defaultValue="all">
      <TabsTrigger value="all">All</TabsTrigger>
      <TabsContent value="all">
        <Input placeholder="Search orders" />
        <Select>
          <SelectTrigger aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Open</SelectItem>
          </SelectContent>
        </Select>
        <Button isLoading={saving}>
          <SearchIcon />
          Search
        </Button>
        <Button asChild>
          <a href="/orders">Orders</a>
        </Button>
      </TabsContent>
    </Tabs>
  )
}
