import * as React from "react"
import { cn } from "@/lib/utils"

interface AutoResizeTextareaProps extends React.ComponentProps<"textarea"> {
  minHeight?: number
  maxHeight?: number
}

const AutoResizeTextarea = React.forwardRef<
  HTMLTextAreaElement,
  AutoResizeTextareaProps
>(({ className, minHeight = 60, maxHeight, onChange, ...props }, ref) => {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  
  // Use the forwarded ref or our internal ref
  const combinedRef = React.useCallback((node: HTMLTextAreaElement) => {
    if (typeof ref === 'function') {
      ref(node)
    } else if (ref) {
      ref.current = node
    }
    textareaRef.current = node
  }, [ref])

  const adjustHeight = React.useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    // Reset height to auto to get the correct scrollHeight
    textarea.style.height = 'auto'
    
    // Calculate the new height
    let newHeight = Math.max(minHeight, textarea.scrollHeight)
    
    // Apply max height constraint if specified
    if (maxHeight) {
      newHeight = Math.min(newHeight, maxHeight)
    }
    
    // Set the new height
    textarea.style.height = `${newHeight}px`
    
    // Enable scrolling if content exceeds max height
    if (maxHeight && textarea.scrollHeight > maxHeight) {
      textarea.style.overflowY = 'auto'
    } else {
      textarea.style.overflowY = 'hidden'
    }
  }, [minHeight, maxHeight])

  // Adjust height when content changes
  React.useLayoutEffect(() => {
    adjustHeight()
  })

  const handleChange = React.useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    // Call the original onChange handler if provided
    if (onChange) {
      onChange(e)
    }
    
    // Adjust height after content change
    // Use setTimeout to ensure the DOM is updated
    setTimeout(adjustHeight, 0)
  }, [onChange, adjustHeight])

  return (
    <textarea
      className={cn(
        "flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm resize-none transition-all duration-200 ease-in-out",
        className
      )}
      ref={combinedRef}
      onChange={handleChange}
      style={{ 
        minHeight: `${minHeight}px`,
        ...(maxHeight && { maxHeight: `${maxHeight}px` })
      }}
      {...props}
    />
  )
})

AutoResizeTextarea.displayName = "AutoResizeTextarea"

export { AutoResizeTextarea }
export type { AutoResizeTextareaProps }