import { Collapsible as CollapsiblePrimitive } from 'radix-ui'
import { Triangle } from 'lucide-react'
import { Button } from './button'

function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      {...props}
    />
  )
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      {...props}
    />
  )
}

function CollapsibleHeadingButton({ children }: React.PropsWithChildren) {
  return (
    <CollapsibleTrigger asChild>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="gap-2 bg-transparent px-0 hover:bg-transparent active:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent"
      >
        {children}
        <Triangle
          aria-hidden="true"
          className="size-2.5 rotate-90 fill-current stroke-none group-aria-expanded/button:rotate-180 transition-all"
        />
      </Button>
    </CollapsibleTrigger>
  )
}

export {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  CollapsibleHeadingButton,
}
