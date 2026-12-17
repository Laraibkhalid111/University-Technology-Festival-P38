// The reason a form field was rejected, linked to its input with aria-describedby.
function FieldError({ id, error }) {
  if (!error) return null
  return (
    <p id={id} className="field__error">
      <span className="visually-hidden">Error: </span>
      {error.message}
    </p>
  )
}

export default FieldError
