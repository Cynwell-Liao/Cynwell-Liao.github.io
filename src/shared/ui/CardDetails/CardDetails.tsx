interface CardDetailsProps {
  description: string
  items: readonly string[]
}

export function CardDetails({ description, items }: CardDetailsProps) {
  return (
    <>
      <p className="brand-title mb-8 block text-base leading-snug font-semibold text-slate-900 dark:text-slate-100">
        {description}
      </p>

      <ul className="space-y-3 border-t border-slate-200 pt-6 dark:border-white/10">
        {items.map((item) => (
          <li
            className="flex items-start gap-3 text-sm leading-snug font-normal text-slate-600 dark:text-slate-400"
            key={item}
          >
            <span
              aria-hidden="true"
              className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full"
              style={{
                backgroundColor: 'var(--brand-color, #e384b2)',
                boxShadow: '0 0 8px var(--brand-color, #e384b2)',
              }}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
