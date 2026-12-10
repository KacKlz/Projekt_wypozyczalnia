import { CreditCard, Mail, MapPin, Phone, User } from 'lucide-react';
import { FIELD_LIMITS } from './bookingValidation';

const baseInputClass =
    'w-full rounded-xl border bg-field px-3 py-2 text-xs font-medium text-fg placeholder:text-fg-subtle outline-none transition disabled:cursor-not-allowed disabled:opacity-50';

function getInputClass(hasError) {
    return `${baseInputClass} ${
        hasError
            ? 'border-danger focus:border-danger'
            : 'border-line-strong focus:border-primary'
    }`;
}

const CUSTOMER_FIELDS = [
    {
        name: 'firstName',
        label: 'First name',
        type: 'text',
        placeholder: 'Jan',
        autoComplete: 'given-name',
        icon: User,
        required: true,
        maxLength: FIELD_LIMITS.firstName,
    },
    {
        name: 'lastName',
        label: 'Last name',
        type: 'text',
        placeholder: 'Kowalski',
        autoComplete: 'family-name',
        icon: User,
        required: true,
        maxLength: FIELD_LIMITS.lastName,
    },
    {
        name: 'email',
        label: 'Email address (for confirmation)',
        type: 'email',
        placeholder: 'jan.kowalski@example.com',
        autoComplete: 'email',
        icon: Mail,
        required: true,
        maxLength: FIELD_LIMITS.email,
    },
    {
        name: 'phone',
        label: 'Phone number',
        type: 'tel',
        placeholder: '+48 123 456 789',
        autoComplete: 'tel',
        icon: Phone,
        required: true,
        maxLength: FIELD_LIMITS.phone,
    },
    {
        name: 'driverLicenseNumber',
        label: "Driver's license number",
        type: 'text',
        placeholder: 'ABC123456',
        autoComplete: 'off',
        icon: CreditCard,
        required: true,
        maxLength: FIELD_LIMITS.driverLicenseNumber,
    },
    {
        name: 'dateOfBirth',
        label: 'Date of birth',
        type: 'date',
        placeholder: '',
        autoComplete: 'bday',
        icon: CreditCard,
        required: true,
    },
];

const ADDRESS_FIELDS = [
    {
        name: 'streetAddress',
        label: 'Street address',
        type: 'text',
        placeholder: 'ul. Marszałkowska 10/5',
        autoComplete: 'street-address',
        icon: MapPin,
        required: true,
        maxLength: FIELD_LIMITS.streetAddress,
        colSpan: 'sm:col-span-2',
    },
    {
        name: 'city',
        label: 'City',
        type: 'text',
        placeholder: 'Warsaw',
        autoComplete: 'address-level2',
        icon: MapPin,
        required: true,
        maxLength: FIELD_LIMITS.city,
    },
    {
        name: 'postalCode',
        label: 'Postal code',
        type: 'text',
        placeholder: '00-001',
        autoComplete: 'postal-code',
        icon: MapPin,
        required: true,
        maxLength: FIELD_LIMITS.postalCode,
    },
];

function BookingInputField({ field, value, error, onChange, onBlur, disabled }) {
    const {
        name,
        label,
        type,
        placeholder,
        autoComplete,
        icon: Icon,
        required,
        maxLength,
        colSpan = '',
    } = field;
    const inputId = `booking-${name}`;
    const errorId = `${inputId}-error`;

    return (
        <div className={colSpan}>
            <label
                htmlFor={inputId}
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-fg-secondary"
            >
                <Icon className="h-3.5 w-3.5 text-link" />
                <span>
                    {label}
                    {required && <span className="ml-0.5 text-danger-fg">*</span>}
                </span>
            </label>
            <input
                id={inputId}
                name={name}
                type={type}
                value={value}
                onChange={(e) => onChange(name, e.target.value)}
                onBlur={() => onBlur(name)}
                placeholder={placeholder}
                autoComplete={autoComplete}
                maxLength={maxLength}
                aria-required={required}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                disabled={disabled}
                className={getInputClass(Boolean(error))}
            />
            {error && (
                <p id={errorId} className="mt-1 text-[0.7rem] font-medium text-danger-fg">
                    {error}
                </p>
            )}
        </div>
    );
}

/**
 * Frontend-only driver & contact details form rendered inside BookingModal.
 */
function BookingCustomerForm({
    details,
    errors = {},
    onChange,
    onBlur = () => {},
    disabled = false,
}) {
    const notesError = errors.notes;

    return (
        <div className="space-y-4 rounded-2xl border border-line-soft bg-field/60 p-4">
            <div className="border-b border-line-soft pb-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-fg uppercase">
                    <User className="h-3.5 w-3.5 text-link" />
                    Driver &amp; Contact Details
                </h3>
                <p className="mt-0.5 text-[0.7rem] text-fg-muted">
                    Enter your details below. A booking confirmation with dates and total price will be sent to your email.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {CUSTOMER_FIELDS.map((field) => (
                    <BookingInputField
                        key={field.name}
                        field={field}
                        value={details[field.name]}
                        error={errors[field.name]}
                        onChange={onChange}
                        onBlur={onBlur}
                        disabled={disabled}
                    />
                ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ADDRESS_FIELDS.map((field) => (
                    <BookingInputField
                        key={field.name}
                        field={field}
                        value={details[field.name]}
                        error={errors[field.name]}
                        onChange={onChange}
                        onBlur={onBlur}
                        disabled={disabled}
                    />
                ))}
            </div>

            <div>
                <div className="mb-1.5 flex items-center justify-between">
                    <label
                        htmlFor="booking-notes"
                        className="block text-xs font-semibold text-fg-secondary"
                    >
                        Additional notes (optional)
                    </label>
                    <span className="text-[0.65rem] text-fg-subtle">
                        {details.notes.length}/{FIELD_LIMITS.notes}
                    </span>
                </div>
                <textarea
                    id="booking-notes"
                    name="notes"
                    rows={2}
                    value={details.notes}
                    onChange={(e) => onChange('notes', e.target.value)}
                    onBlur={() => onBlur('notes')}
                    maxLength={FIELD_LIMITS.notes}
                    placeholder="Child seat, GPS, flight number, or additional requests..."
                    aria-invalid={Boolean(notesError)}
                    aria-describedby={notesError ? 'booking-notes-error' : undefined}
                    disabled={disabled}
                    className={`${getInputClass(Boolean(notesError))} resize-none`}
                />
                {notesError && (
                    <p id="booking-notes-error" className="mt-1 text-[0.7rem] font-medium text-danger-fg">
                        {notesError}
                    </p>
                )}
            </div>
        </div>
    );
}

export default BookingCustomerForm;
