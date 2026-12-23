export default function SectionHead({ title, id, children }) {
  return (
    <header className="section-head">
      <h2 id={id}>{title}</h2>
      {children && <p className="section-lede">{children}</p>}
    </header>
  )
}
