const MIN_CHARACTERS = 15;
const MAX_BYTES = 72;
const encoder = new TextEncoder();

export const passwordHint = `Minstens ${MIN_CHARACTERS} tekens en maximaal ${MAX_BYTES} UTF-8-bytes. Spaties zijn toegestaan. Emoji en accenten kunnen meerdere bytes innemen.`;

// Alleen voor nieuwe wachtwoorden. Geef de oorspronkelijke invoer ongewijzigd door aan bcrypt.
export function validateNewPassword(password) {
    if (typeof password !== 'string' || !password.trim()) {
        return 'Vul een wachtwoord in als tekst.';
    }

    // Losse surrogaten zouden bij UTF-8-encoding door een vervangteken worden vervangen.
    if (/[\uD800-\uDFFF]/u.test(password)) {
        return 'Het wachtwoord bevat ongeldige Unicode.';
    }

    // bcrypt verwerkt alleen de eerste 72 bytes. Weiger te lange invoer vóór het hashen.
    if (encoder.encode(password).byteLength > MAX_BYTES) {
        return `Het wachtwoord mag maximaal ${MAX_BYTES} UTF-8-bytes bevatten.`;
    }

    // Tel Unicode-codepunten, zodat bijvoorbeeld een emoji niet dubbel telt.
    if (Array.from(password).length < MIN_CHARACTERS) {
        return `Het wachtwoord moet minstens ${MIN_CHARACTERS} tekens bevatten.`;
    }
    return null;
}
