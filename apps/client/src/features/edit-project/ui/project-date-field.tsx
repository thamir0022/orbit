import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Calendar } from '@/shared/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Separator } from '@/shared/ui/separator'
import { cn } from '@/shared/lib/utils'
import {
  formatDateLabel,
  formatDateValue,
  parseDateValue,
} from '../lib/update-project.utils'

interface ProjectDateFieldProps {
  readonly id: string
  readonly label: string
  readonly value?: string
  readonly invalid: boolean
  readonly minDate?: string
  readonly maxDate?: string
  readonly onChange: (value: string) => void
}

export const ProjectDateField = ({
  id,
  label,
  value,
  invalid,
  minDate,
  maxDate,
  onChange,
}: ProjectDateFieldProps) => {
  const [open, setOpen] = useState(false)
  const selectedDate = parseDateValue(value)
  const minimumDate = parseDateValue(minDate)
  const maximumDate = parseDateValue(maxDate)
  const bookedDates = [
    ...(minimumDate ? [{ before: minimumDate }] : []),
    ...(maximumDate ? [{ after: maximumDate }] : []),
  ]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size="sm"
          className={cn(
            'h-8 rounded-full px-2.5',
            'justify-start gap-1.5',
            'font-normal',
            'shadow-none',
            'hover:bg-accent',
            'focus-visible:ring-1',
            invalid && 'border-destructive'
          )}
          aria-label={
            value
              ? `${label}: ${formatDateLabel(value)}`
              : `Set ${label.toLowerCase()}`
          }
          aria-invalid={invalid}
          aria-haspopup="dialog"
        >
          <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{value ? formatDateLabel(value) : label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selectedDate}
          disabled={bookedDates.length > 0 ? bookedDates : undefined}
          onSelect={(nextDate) => {
            if (!nextDate) {
              return
            }
            onChange(formatDateValue(nextDate))
            setOpen(false)
          }}
        />
        {value && (
          <>
            <Separator />
            <div className="p-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                Clear date
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
