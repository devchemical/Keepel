import { Home } from "@/components/home/home"
import { localToday } from "@/lib/data/calendar-day"

export default function HomePage() {
  // From the server, so that both renders of the example agree on the day.
  return <Home today={localToday()} />
}
