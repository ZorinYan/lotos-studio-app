import { getLegalDocument, type LegalDocId } from '../content/legal'
import './LegalDocumentPage.css'

type LegalDocumentPageProps = {
  doc: LegalDocId
  onBack?: () => void
}

export function LegalDocumentPage({ doc, onBack }: LegalDocumentPageProps) {
  const documentData = getLegalDocument(doc)

  return (
    <div className="legal-page">
      <header className="legal-page__header">
        {onBack ? (
          <button type="button" className="legal-page__back" onClick={onBack}>
            Назад
          </button>
        ) : (
          <a className="legal-page__back" href="/">
            В приложение
          </a>
        )}
        <p className="legal-page__brand">Мой Lotos</p>
      </header>
      <article className="legal-page__article">
        <h1 className="legal-page__title">{documentData.title}</h1>
        <p className="legal-page__updated">Редакция от {documentData.updated}</p>
        <p className="legal-page__intro">{documentData.intro}</p>
        {documentData.sections.map((section) => (
          <section key={section.title} className="legal-page__section">
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  )
}

export function legalDocFromPath(pathname: string): LegalDocId | null {
  if (pathname === '/privacy' || pathname === '/privacy.html') return 'privacy'
  if (pathname === '/terms' || pathname === '/terms.html') return 'terms'
  return null
}
