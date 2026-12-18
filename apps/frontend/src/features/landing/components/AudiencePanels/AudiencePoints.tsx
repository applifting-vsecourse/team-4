import type { TablerIcon } from "@tabler/icons-react"

export type AudiencePoint = { icon: TablerIcon; title: string; text: string }

export function AudiencePoints({ points }: { points: AudiencePoint[] }) {
  return (
    <ul className="flex flex-col gap-5">
      {points.map(({ icon: Icon, title, text }) => (
        <li
          key={title}
          className="flex gap-4"
        >
          <Icon
            aria-hidden
            className="mt-0.5 size-6 shrink-0"
          />
          <div>
            <h4 className="font-semibold">{title}</h4>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
