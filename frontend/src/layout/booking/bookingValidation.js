const UNSAFE_INPUT_REGEX = /[<>]|javascript:|on\w+\s*=/i;
const NAME_REGEX = /^[\p{L}][\p{L}\s'-]{2,29}$/u;
const EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const PHONE_FORMAT_REGEX = /^\+?[\d\s\-()]{9,20}$/;
const LICENSE_FORMAT_REGEX = /^[A-Za-z0-9][A-Za-z0-9/-]{3,18}[A-Za-z0-9]$/;
const STREET_FORMAT_REGEX = /^[\p{L}\d\s.,/#'-]{5,100}$/u;
const CITY_FORMAT_REGEX = /^[\p{L}][\p{L}\s.'-]{1,49}$/u;
const POSTAL_FORMAT_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,8}[A-Za-z0-9]$/;

export const FIELD_LIMITS = {
    firstName: 30,
    lastName: 30,
    email: 100,
    phone: 20,
    driverLicenseNumber: 20,
    streetAddress: 100,
    city: 50,
    postalCode: 10,
    notes: 500,
};

/**
 * Strips angle brackets so users cannot type HTML/script tags into inputs.
 */
export function sanitizeBookingInput(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/[<>]/g, '');
}

function hasUnsafeContent(value) {
    return UNSAFE_INPUT_REGEX.test(value);
}

function validatePersonName(value, label) {
    const trimmed = (value || '').trim();
    if (!trimmed) return `${label} is required.`;
    if (hasUnsafeContent(trimmed)) return `${label} contains disallowed characters.`;
    if (trimmed.length <= 2) return `${label} must be more than 2 characters.`;
    if (trimmed.length > FIELD_LIMITS.firstName) {
        return `${label} cannot exceed ${FIELD_LIMITS.firstName} characters.`;
    }
    if (!NAME_REGEX.test(trimmed)) {
        return `${label} can only contain letters, spaces, hyphens, and apostrophes.`;
    }
    return '';
}

function validateEmailField(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'Email address is required.';
    if (hasUnsafeContent(trimmed)) return 'Email contains disallowed characters.';
    if (trimmed.length > FIELD_LIMITS.email) {
        return `Email cannot exceed ${FIELD_LIMITS.email} characters.`;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
        return 'Please enter a valid email address (e.g. name@domain.com).';
    }
    return '';
}

function validatePhoneField(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'Phone number is required.';
    if (hasUnsafeContent(trimmed)) return 'Phone number contains disallowed characters.';
    if (!PHONE_FORMAT_REGEX.test(trimmed)) {
        return 'Enter a valid phone number (9–15 digits, e.g. +48 123 456 789).';
    }

    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
        return 'Phone number must contain between 9 and 15 digits.';
    }

    // Reject fake/repetitive numbers like 111111111 or 1212121212
    const uniqueDigits = new Set(digits);
    if (uniqueDigits.size <= 2) {
        return 'Please enter a real phone number (avoid repeating digits).';
    }

    if (
        '0123456789012345'.includes(digits) ||
        '9876543210987654'.includes(digits)
    ) {
        return 'Please enter a real phone number (avoid sequential digits).';
    }

    return '';
}

function validateDriverLicense(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return "Driver's license number is required.";
    if (hasUnsafeContent(trimmed)) return "Driver's license contains disallowed characters.";
    if (trimmed.length < 5 || trimmed.length > FIELD_LIMITS.driverLicenseNumber) {
        return `Driver's license must be between 5 and ${FIELD_LIMITS.driverLicenseNumber} characters.`;
    }
    if (!LICENSE_FORMAT_REGEX.test(trimmed) || !/\d/.test(trimmed)) {
        return "Enter a valid driver's license number (letters, digits, / or -).";
    }
    const alnum = trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (new Set(alnum).size <= 2) {
        return "Please enter a valid driver's license number.";
    }
    return '';
}

function validateDateOfBirth(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'Date of birth is required.';

    const parts = trimmed.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return 'Please enter a valid date of birth.';
    }

    const [year, month, day] = parts;
    const birthDate = new Date(year, month - 1, day);
    if (
        birthDate.getFullYear() !== year ||
        birthDate.getMonth() !== month - 1 ||
        birthDate.getDate() !== day
    ) {
        return 'Please enter a valid calendar date.';
    }

    const today = new Date();
    if (birthDate > today) {
        return 'Date of birth cannot be in the future.';
    }

    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() + 1 - month;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
        age -= 1;
    }

    if (age < 18) {
        return 'Driver must be at least 18 years old.';
    }
    if (age > 120) {
        return 'Please enter a valid date of birth.';
    }
    return '';
}

function validateStreetAddress(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'Street address is required.';
    if (hasUnsafeContent(trimmed)) return 'Street address contains disallowed characters.';
    if (trimmed.length < 5 || trimmed.length > FIELD_LIMITS.streetAddress) {
        return `Street address must be between 5 and ${FIELD_LIMITS.streetAddress} characters.`;
    }
    if (!STREET_FORMAT_REGEX.test(trimmed) || !/\p{L}/u.test(trimmed) || !/\d/.test(trimmed)) {
        return 'Enter a valid street address including street name and building number.';
    }
    return '';
}

function validateCityField(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'City is required.';
    if (hasUnsafeContent(trimmed)) return 'City contains disallowed characters.';
    if (trimmed.length < 2 || trimmed.length > FIELD_LIMITS.city) {
        return `City must be between 2 and ${FIELD_LIMITS.city} characters.`;
    }
    if (!CITY_FORMAT_REGEX.test(trimmed)) {
        return 'City can only contain letters, spaces, hyphens, and periods.';
    }
    return '';
}

function validatePostalCode(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return 'Postal code is required.';
    if (hasUnsafeContent(trimmed)) return 'Postal code contains disallowed characters.';
    if (trimmed.length < 3 || trimmed.length > FIELD_LIMITS.postalCode) {
        return `Postal code must be between 3 and ${FIELD_LIMITS.postalCode} characters.`;
    }
    if (!POSTAL_FORMAT_REGEX.test(trimmed) || !/\d/.test(trimmed)) {
        return 'Enter a valid postal code (e.g. 00-001 or 10001).';
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length > 0 && /^0+$/.test(digitsOnly)) {
        return 'Please enter a valid postal code.';
    }
    return '';
}

function validateNotesField(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return '';
    if (hasUnsafeContent(trimmed)) return 'Notes contain disallowed characters.';
    if (trimmed.length > FIELD_LIMITS.notes) {
        return `Notes cannot exceed ${FIELD_LIMITS.notes} characters.`;
    }
    return '';
}

const FIELD_VALIDATORS = {
    firstName: (v) => validatePersonName(v, 'First name'),
    lastName: (v) => validatePersonName(v, 'Last name'),
    email: validateEmailField,
    phone: validatePhoneField,
    driverLicenseNumber: validateDriverLicense,
    dateOfBirth: validateDateOfBirth,
    streetAddress: validateStreetAddress,
    city: validateCityField,
    postalCode: validatePostalCode,
    notes: validateNotesField,
};

/**
 * Validates a single booking customer field and returns an error string (or '' if valid).
 */
export function validateBookingField(fieldName, value) {
    const validator = FIELD_VALIDATORS[fieldName];
    return validator ? validator(value) : '';
}

/**
 * Validates all booking customer fields and returns { isValid, errors }.
 */
export function validateBookingCustomerForm(details) {
    const errors = {};
    for (const fieldName of Object.keys(FIELD_VALIDATORS)) {
        const error = validateBookingField(fieldName, details[fieldName]);
        if (error) {
            errors[fieldName] = error;
        }
    }
    return {
        isValid: Object.keys(errors).length === 0,
        errors,
    };
}
