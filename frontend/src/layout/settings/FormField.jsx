// Border color is not included here, it depends on the validation state.
// Colors come from design tokens (styles/theme/tokens.css), so the field works in both themes.
const baseInputClass =
    'w-full rounded-lg border bg-field px-4 py-2.5 text-fg placeholder:text-fg-subtle focus:outline-none';

// Labeled input with validation error message and accessibility attributes
function FormField({ id, label, error, className = '', ...inputProps }) {
    const errorId = `${id}-error`;

    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-secondary">
                {label}
            </label>
            <input
                id={id}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                // line-strong (not line): the field must stay visible on a white card in the light theme
                className={`${baseInputClass} ${error ? 'border-danger' : 'border-line-strong focus:border-primary'}`}
                {...inputProps}
            />
            {error && (
                <p id={errorId} className="mt-1.5 text-sm text-danger-fg">
                    {error}
                </p>
            )}
        </div>
    );
}

export default FormField;
