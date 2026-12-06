// A theory question as it is printed: the introduction, the diagrams and each part with what it is worth. Used while writing and while marking.

export function Diagrams({ images }) {
  if (!images || images.length === 0) return null
  return images.map((image) => <img key={image.url} src={image.url} alt={image.alt || 'Diagram for this question'} className="my-3 block h-auto max-w-full rounded-xl bg-white" />)
}

export function QuestionHead({ question }) {
  return (
    <>
      <h3 className="m-0 mb-1 flex flex-wrap items-baseline justify-between gap-2 text-base font-extrabold">
        <span>Question {question.name}</span>
        <span className="text-sm font-semibold text-muted">{question.totalMarks} marks</span>
      </h3>
      {question.stem && <p className="m-0 mb-3 whitespace-pre-line leading-relaxed">{question.stem}</p>}
      <Diagrams images={question.images} />
    </>
  )
}

export function PartPrompt({ part }) {
  return (
    <>
      <p className="m-0 whitespace-pre-line leading-relaxed">
        <strong>({part.label})</strong> {part.prompt} <span className="text-sm text-muted">[{part.marks}]</span>
      </p>
      <Diagrams images={part.images} />
    </>
  )
}
