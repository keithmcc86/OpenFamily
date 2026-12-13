/**
 * A family member's save without the photo when it is the one already saved:
 * the server leaves a missing photo as it is, so an unchanged photo (up to a
 * megabyte or so) is not sent again on every save. A new member sends it all.
 */
export const withoutUnchangedPhoto = <P extends { avatar_url?: string | null }>(
    payload: P,
    saved: { avatar_url?: string | null } | null,
): P | Omit<P, 'avatar_url'> => {
    if (saved === null || (payload.avatar_url ?? null) !== (saved.avatar_url ?? null)) return payload;
    const { avatar_url: _unchanged, ...rest } = payload;
    return rest;
};
