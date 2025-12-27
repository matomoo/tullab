export function TwH1({ text }: { text: string }) {
  return (
    <h1 className="scroll-m-20 text-center text-4xl font-extrabold tracking-tight text-balance">
      {text}
    </h1>
  )
}
export function TwH2({ text }: { text: string }) {
  return (
    <h1 className="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
      {text}
    </h1>
  )
}

export function TwH3({ text }: { text: string }) {
  return (
    <h1 className="scroll-m-20 text-2xl font-semibold tracking-tight">
      {text}
    </h1>
  )
}

export function TwH4({ text }: { text: string }) {
  return (
    <h1 className="scroll-m-20 text-xl font-semibold tracking-tight">
      {text}
    </h1>
  )
}

export function TwParagraph({ text }: { text: string }) {
  return (
    <h1 className="leading-7 [&:not(:first-child)]:mt-6">
      {text}
    </h1>
  )
}

export function TwLead({ text }: { text: string }) {
  return (
    <h1 className="text-muted-foreground text-xl">
      {text}
    </h1>
  )
}

export function TwLarge({ text }: { text: string }) {
  return (
    <h1 className="text-lg font-semibold">
      {text}
    </h1>
  )
}

export function TwSmall({ text }: { text: string }) {
  return (
    <h1 className="text-sm leading-none font-medium">
      {text}
    </h1>
  )
}

export function TwMuted({ text }: { text: string }) {
  return (
    <h1 className="text-muted-foreground text-sm">
      {text}
    </h1>
  )
}

