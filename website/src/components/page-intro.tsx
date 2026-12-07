export function PageIntro({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return <header className="enter flex flex-wrap items-end justify-between gap-5 rounded-[1.5rem] border border-transparent bg-secondary/60 px-6 py-7 sm:px-9 sm:py-9">
    <div>
      <h1 className="hero-title text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      {body && <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{body}</p>}
    </div>
    {children}
  </header>;
}
