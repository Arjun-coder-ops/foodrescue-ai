import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/*
 * Atelier Button: quiet-luxury pills on light ground.
 *   - default IS the signature: a deep forest-green pill, a faint top light
 *     caught on its upper rim, one soft green-tinted drop shadow. Hover
 *     deepens the green like ink soaking in; press settles it flat.
 *   - secondary: the warm gray chip from the reference toolbar (USD, 6 Months).
 *   - outline / ghost stay hairline and understated; nothing shouts.
 */

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "text-sm font-medium leading-none",
    "rounded-full cursor-pointer select-none",
    "transition-[background-color,border-color,box-shadow,transform] duration-fast",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50",
    "active:translate-y-px active:[box-shadow:var(--shadow-s)]",
  ].join(" "),
  {
    variants: {
      variant: {
        // The hero treatment lives on `default` (showcase + templates render
        // the primary CTA with no variant prop).
        default:
          "bg-primary text-primary-foreground " +
          "[box-shadow:var(--shadow-button)] " +
          "hover:bg-primary-hover hover:[box-shadow:var(--shadow-button-hover)]",
        primary:
          "bg-primary text-primary-foreground " +
          "[box-shadow:var(--shadow-button)] " +
          "hover:bg-primary-hover hover:[box-shadow:var(--shadow-button-hover)]",
        secondary:
          "bg-secondary text-secondary-foreground border border-border " +
          "[box-shadow:var(--shadow-s)] " +
          "hover:bg-muted hover:border-ring/25",
        outline:
          "bg-card text-foreground border border-border " +
          "[box-shadow:var(--shadow-s)] " +
          "hover:bg-secondary hover:border-ring/25",
        ghost:
          "bg-transparent text-muted-foreground " +
          "hover:bg-secondary hover:text-foreground",
        destructive:
          "bg-destructive text-destructive-foreground " +
          "[box-shadow:inset_0_0.0625rem_0_oklch(1_0_0/0.16),0_0.0625rem_0.125rem_oklch(0.3_0.12_28/0.12),0_0.1875rem_0.625rem_-0.125rem_oklch(0.3_0.12_28/0.1)] " +
          "hover:brightness-95",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3.5 text-xs",
        default: "h-9 px-5",
        lg: "h-10 px-6",
        icon: "h-9 w-9",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends Omit<ButtonPrimitive.Props, "className">,
    VariantProps<typeof buttonVariants> {
  className?: string
  asChild?: boolean
}

/** Whether a style prop is Base UI's callback form, which reads the button state. */
function isStyleCallback(
  style: ButtonPrimitive.Props["style"]
): style is (state: ButtonPrimitive.State) => React.CSSProperties | undefined {
  return typeof style === "function"
}

/** The props of a link child that the slot reads or replaces. */
type LinkChildProps = {
  href?: string
  tabIndex?: number
  "aria-disabled"?: boolean
  onClick?: React.MouseEventHandler
  onClickCapture?: React.MouseEventHandler
  onAuxClickCapture?: React.MouseEventHandler
}

/** Whether an `asChild` child is a link: an element with a defined `href`. An anchor without one is not. */
function isLinkElement(
  element: React.ReactElement
): element is React.ReactElement<LinkChildProps> {
  const props: unknown = element.props
  return typeof props === "object" && props !== null && "href" in props && props.href !== undefined
}

/** Whether an element type is a plain tag such as "div", not a component. */
function isPlainTag(type: React.ReactElement["type"]): type is string {
  return typeof type === "string"
}

/** Stops a disabled link from navigating, with any button, or running its own handlers. */
function blockActivation(event: React.MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
}

/**
 * The `asChild` path. A link child stays a link: it takes the button's classes
 * and props, with no button role. A disabled link is marked `aria-disabled`,
 * leaves the tab order unless `focusableWhenDisabled` is set, and ignores
 * clicks. Any other child renders through Base UI's Button, which owns `type`,
 * `disabled` and keyboard activation. A plain tag that is not a <button>
 * defaults to `nativeButton={false}`, so it keeps the button role. [BD-2016]
 */
const ButtonSlot = React.forwardRef<
  HTMLElement,
  Omit<ButtonPrimitive.Props, "render" | "className"> & {
    render: React.ReactElement
    className?: string
  }
>(({ render, children, ...props }, ref) => {
  // Layers passed to the slot go inside the child element, because the
  // child's own props win the merge and would replace them.
  const element = children === undefined ? render : React.cloneElement(render, undefined, children)
  // A caller's `nativeButton={true}` keeps a custom child on the button path, even when it takes an `href` as data.
  const isLink = props.nativeButton !== true && isLinkElement(element)
  const {
    style,
    disabled,
    focusableWhenDisabled,
    nativeButton: _nativeButton,
    type: _type,
    onClick,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    ...linkProps
  } = props
  const state = { disabled: Boolean(disabled) }
  // The disabled attributes go on the child itself, so its own props cannot
  // undo them in the merge.
  const disabledLink =
    isLink && disabled
      ? React.cloneElement(element, {
          "aria-disabled": true,
          tabIndex: focusableWhenDisabled ? (element.props.tabIndex ?? linkProps.tabIndex) : -1,
          onClick: blockActivation,
          onClickCapture: blockActivation,
          onAuxClickCapture: blockActivation,
        })
      : undefined
  const link = useRender({
    enabled: isLink,
    render: disabledLink ?? element,
    ref,
    state,
    props: {
      ...linkProps,
      ...(disabled ? undefined : { onClick, onKeyDown, onKeyUp, onPointerDown }),
      style: isStyleCallback(style) ? style(state) : style,
    },
  })
  if (isLink) return link
  // A caller's `nativeButton` wins. Otherwise a plain tag other than <button>, such
  // as a <div> or an <a> with no href, is non-native and keeps its button role.
  const nativeButton = props.nativeButton ?? (!isPlainTag(element.type) || element.type === "button")
  if (element.type === React.Fragment) {
    // This fallback always renders a native <button>, so Enter submits its form.
    return (
      <ButtonPrimitive ref={ref} {...props} nativeButton>
        {element}
      </ButtonPrimitive>
    )
  }
  return <ButtonPrimitive ref={ref} {...props} nativeButton={nativeButton} render={element} />
})
ButtonSlot.displayName = "ButtonSlot"

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    // Callers written against the Radix API pass the element to become as a
    // child: <Button asChild><Link>…</Link></Button>. Base UI has no asChild,
    // it composes through `render`. Without this the prop reaches the DOM and
    // the anchor nests inside the button instead of replacing it, which stacks
    // the icon above the label and puts a link inside a button.
    if (asChild && React.isValidElement(props.children)) {
      const { children, ...rest } = props
      return (
        <ButtonSlot
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          {...rest}
          // After the spread, so an explicit asChild child wins over a stray
          // render prop rather than being silently replaced by it.
          // SAFETY: this branch runs only when `asChild` is set, and the caller then
          // owns passing a single element for the slot to clone.
          render={children as React.ReactElement}
        />
      )
    }

    return (
      <ButtonPrimitive
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
