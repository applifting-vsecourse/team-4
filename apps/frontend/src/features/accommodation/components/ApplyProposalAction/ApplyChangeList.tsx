type ApplyChangeListProps = { title: string; items: { id: string; text: string }[] }

export function ApplyChangeList({ title, items }: ApplyChangeListProps) {
  if (items.length === 0) return null
  return (
    <div className="space-y-1">
      <p className="font-medium">
        {title} ({items.length})
      </p>
      <ul className="list-disc space-y-1 pl-6">
        {items.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </div>
  )
}
