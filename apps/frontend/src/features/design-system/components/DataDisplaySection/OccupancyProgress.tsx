import { Progress } from "@/components/ui/progress"

export function OccupancyProgress() {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span id="ds-progress-label">Obsazenost</span>
        <span className="font-mono">32 / 40</span>
      </div>
      <Progress
        value={80}
        aria-labelledby="ds-progress-label"
      />
    </div>
  )
}
