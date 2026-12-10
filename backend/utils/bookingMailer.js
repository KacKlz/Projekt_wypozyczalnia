const nodemailer = require("nodemailer");

const EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

const mailUser = process.env.SMTP_USER || process.env.GMAIL_USER;
const mailPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
const ownerEmail = process.env.CONTACT_EMAIL_TO || mailUser;

const transporter = process.env.SMTP_HOST
    ? nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === "true",
          auth: {
              user: mailUser,
              pass: mailPass,
          },
      })
    : nodemailer.createTransport({
          service: "gmail",
          auth: {
              user: mailUser,
              pass: mailPass,
          },
      });

const escapeHtml = (str) =>
    String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

function sanitizeText(value) {
    return typeof value === "string" ? value.replace(/[<>]/g, "").trim() : "";
}

function normalizeCustomerInfo(customerDetails, fallbackEmail) {
    const firstName = sanitizeText(customerDetails.firstName);
    const lastName = sanitizeText(customerDetails.lastName);
    const rawEmail = sanitizeText(customerDetails.email);

    return {
        fullName: [firstName, lastName].filter(Boolean).join(" ") || "Customer",
        email: rawEmail || fallbackEmail,
        rawEmail,
        phone: sanitizeText(customerDetails.phone) || "N/A",
        driverLicense: sanitizeText(customerDetails.driverLicenseNumber) || "N/A",
        dateOfBirth: sanitizeText(customerDetails.dateOfBirth) || "N/A",
        address:
            [
                sanitizeText(customerDetails.streetAddress),
                sanitizeText(customerDetails.postalCode),
                sanitizeText(customerDetails.city),
            ]
                .filter(Boolean)
                .join(", ") || "N/A",
        notes: sanitizeText(customerDetails.notes),
    };
}

function buildDriverDetailsText(info) {
    return [
        `Name: ${info.fullName}`,
        `Email: ${info.email}`,
        `Phone: ${info.phone}`,
        `Driver's License: ${info.driverLicense}`,
        `Date of Birth: ${info.dateOfBirth}`,
        `Address: ${info.address}`,
        ...(info.notes ? [`Notes: ${info.notes}`] : []),
    ];
}

function buildDriverDetailsHtml(title, info) {
    return `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <h3 style="margin-top: 0; color: #0f172a; font-size: 15px;">${escapeHtml(title)}</h3>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${escapeHtml(info.fullName)}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Email:</strong> ${escapeHtml(info.email)}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${escapeHtml(info.phone)}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Driver's License:</strong> ${escapeHtml(info.driverLicense)}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Date of Birth:</strong> ${escapeHtml(info.dateOfBirth)}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Address:</strong> ${escapeHtml(info.address)}</p>
            ${info.notes ? `<p style="margin: 8px 0 0; font-size: 14px;"><strong>Notes:</strong> ${escapeHtml(info.notes)}</p>` : ""}
        </div>
    `;
}

/**
 * Sends a booking confirmation email to the customer and a separate
 * notification email to the owner when their addresses differ.
 */
async function sendBookingConfirmationEmail({ booking, customerDetails = {} }) {
    if (!mailUser || !mailPass) {
        console.warn("Pominieto wysylke maila rezerwacji: brak danych SMTP/Gmail w .env");
        return false;
    }

    const rawCustomerEmail = sanitizeText(customerDetails.email);
    const hasValidCustomerEmail = EMAIL_REGEX.test(rawCustomerEmail);
    const recipientEmail = hasValidCustomerEmail ? rawCustomerEmail : ownerEmail;

    if (!recipientEmail) {
        console.warn("Pominieto wysylke maila rezerwacji: brak adresu odbiorcy");
        return false;
    }

    const info = normalizeCustomerInfo(customerDetails, recipientEmail);

    const customerSubject = `[Booking Confirmation] ${booking.carName} (${booking.bookingNumber})`;
    const customerText = [
        `Booking Confirmation - ${booking.bookingNumber}`,
        "",
        `Hello ${info.fullName},`,
        `Your reservation for ${booking.carName} has been confirmed.`,
        "",
        "--- Rental Summary ---",
        `Booking Number: ${booking.bookingNumber}`,
        `Vehicle: ${booking.carName}${booking.plate ? ` (${booking.plate})` : ""}`,
        `Pick-up: ${booking.pickupDate} | ${booking.pickupLocation}`,
        `Return: ${booking.returnDate} | ${booking.returnLocation}`,
        `Duration: ${booking.duration}`,
        `Daily Rate: ${booking.dailyRate || "N/A"}`,
        `Total Price: ${booking.totalPrice || "N/A"}`,
        "",
        "--- Driver & Contact Details ---",
        ...buildDriverDetailsText(info),
        "",
        "--- Included Coverage ---",
        `Insurance: ${booking.details?.insurance || "Standard CDW & Theft Protection"}`,
        `Deposit: ${booking.details?.deposit || "1,000 PLN (refundable)"}`,
        `Mileage: ${booking.details?.mileage || "Unlimited km"}`,
        `24/7 Support: ${booking.details?.support || "+48 22 000 00 00 (24/7)"}`,
    ].join("\n");

    const customerHtml = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 640px; margin: 0 auto;">
            <h2 style="color: #2563eb; margin-bottom: 4px;">Booking Confirmation</h2>
            <p style="margin-top: 0; color: #64748b; font-size: 14px;">
                Reservation <strong>${escapeHtml(booking.bookingNumber)}</strong> &bull; ${escapeHtml(booking.statusLabel || "Confirmed")}
            </p>
            <p>Hello <strong>${escapeHtml(info.fullName)}</strong>,</p>
            <p>Thank you for choosing <strong>Cars-Rent</strong>! Below are the details of your car rental reservation.</p>

            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
                <h3 style="margin-top: 0; color: #0f172a; font-size: 15px;">Rental Summary</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                    <tr><td style="padding: 4px 0; color: #64748b;">Vehicle:</td><td style="padding: 4px 0; font-weight: bold;">${escapeHtml(booking.carName)}${booking.plate ? ` (${escapeHtml(booking.plate)})` : ""}</td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Pick-up:</td><td style="padding: 4px 0;">${escapeHtml(booking.pickupDate)}<br /><span style="color: #475569; font-size: 13px;">${escapeHtml(booking.pickupLocation)}</span></td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Return:</td><td style="padding: 4px 0;">${escapeHtml(booking.returnDate)}<br /><span style="color: #475569; font-size: 13px;">${escapeHtml(booking.returnLocation)}</span></td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Duration:</td><td style="padding: 4px 0;">${escapeHtml(booking.duration)}</td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Daily Rate:</td><td style="padding: 4px 0;">${escapeHtml(booking.dailyRate || "N/A")}</td></tr>
                    <tr><td style="padding: 8px 0 4px; color: #0f172a; font-weight: bold; border-top: 1px solid #cbd5e1;">Total Price:</td><td style="padding: 8px 0 4px; color: #2563eb; font-weight: bold; font-size: 18px; border-top: 1px solid #cbd5e1;">${escapeHtml(booking.totalPrice || "N/A")}</td></tr>
                </table>
            </div>

            ${buildDriverDetailsHtml("Driver & Contact Details", info)}

            <p style="font-size: 12px; color: #64748b;">
                Insurance: ${escapeHtml(booking.details?.insurance || "Standard CDW & Theft Protection")} &bull;
                Deposit: ${escapeHtml(booking.details?.deposit || "1,000 PLN (refundable)")} &bull;
                24/7 Support: ${escapeHtml(booking.details?.support || "+48 22 000 00 00 (24/7)")}
            </p>
        </div>
    `;

    const sends = [
        transporter.sendMail({
            from: `"Cars-Rent Booking" <${mailUser}>`,
            to: recipientEmail,
            subject: customerSubject,
            text: customerText,
            html: customerHtml,
        }),
    ];

    if (ownerEmail && ownerEmail.toLowerCase() !== recipientEmail.toLowerCase()) {
        const ownerSubject = `[New Booking] ${booking.carName} - ${info.fullName} (${booking.bookingNumber})`;
        const ownerText = [
            `New Vehicle Reservation: ${booking.bookingNumber}`,
            "",
            `Vehicle: ${booking.carName}${booking.plate ? ` (${booking.plate})` : ""}`,
            `Pick-up: ${booking.pickupDate} | ${booking.pickupLocation}`,
            `Return: ${booking.returnDate} | ${booking.returnLocation}`,
            `Duration: ${booking.duration}`,
            `Total Price: ${booking.totalPrice || "N/A"}`,
            "",
            "--- Customer Details ---",
            ...buildDriverDetailsText(info),
        ].join("\n");

        const ownerHtml = `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 640px; margin: 0 auto;">
                <h2 style="color: #0f172a; margin-bottom: 4px;">New Booking Received</h2>
                <p style="margin-top: 0; color: #64748b; font-size: 14px;">
                    Reservation <strong>${escapeHtml(booking.bookingNumber)}</strong> &bull; ${escapeHtml(booking.totalPrice || "N/A")}
                </p>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
                    <h3 style="margin-top: 0; color: #0f172a; font-size: 15px;">Reservation Details</h3>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Vehicle:</strong> ${escapeHtml(booking.carName)}${booking.plate ? ` (${escapeHtml(booking.plate)})` : ""}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Pick-up:</strong> ${escapeHtml(booking.pickupDate)} (${escapeHtml(booking.pickupLocation)})</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Return:</strong> ${escapeHtml(booking.returnDate)} (${escapeHtml(booking.returnLocation)})</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Duration:</strong> ${escapeHtml(booking.duration)} &bull; <strong>Total:</strong> <span style="color: #2563eb; font-weight: bold;">${escapeHtml(booking.totalPrice || "N/A")}</span></p>
                </div>
                ${buildDriverDetailsHtml("Customer Details", info)}
            </div>
        `;

        sends.push(
            transporter.sendMail({
                from: `"Cars-Rent System" <${mailUser}>`,
                to: ownerEmail,
                replyTo: info.rawEmail || undefined,
                subject: ownerSubject,
                text: ownerText,
                html: ownerHtml,
            })
        );
    }

    await Promise.all(sends);
    return true;
}

module.exports = { sendBookingConfirmationEmail };
