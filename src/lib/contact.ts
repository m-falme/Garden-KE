export function getSupportWhatsAppUrl(message: string): string | null {
    const number = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;

    if (!number || !/^\d{10,15}$/.test(number)) {
        return null;
    }

    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}