/** A family member's or account's photo: a data-URL image, or null to remove it. */
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/;
const MAX_LENGTH = 1_500_000;

export const checkAvatarDataUrl = (value: unknown): 'ok' | 'format' | 'size' => {
    if (value === null) return 'ok';
    if (typeof value !== 'string' || !IMAGE_DATA_URL.test(value)) return 'format';
    return value.length > MAX_LENGTH ? 'size' : 'ok';
};
