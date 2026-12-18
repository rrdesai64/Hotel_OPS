package com.hotel.ops.dto;

import com.hotel.ops.model.Guest;
import com.hotel.ops.model.IdentityType;

public record GuestResponse(
        Long guestId,
        String guestCode,
        String fullName,
        String phone,
        String email,
        String address,
        IdentityType identityType,
        String identityReference) {

    /** List view: identity document number masked to its last 4 characters. */
    public static GuestResponse listItem(Guest guest) {
        GuestResponse full = from(guest);
        return new GuestResponse(full.guestId(), full.guestCode(), full.fullName(), full.phone(), full.email(),
                full.address(), full.identityType(), mask(full.identityReference()));
    }

    /** Fixed-width prefix so the mask does not reveal the document number's length. */
    static String mask(String reference) {
        if (reference == null) {
            return null;
        }
        return reference.length() <= 4 ? "****" : "****" + reference.substring(reference.length() - 4);
    }

    /** Detail view: full values (needed at the desk to verify the document and to edit the profile). */
    public static GuestResponse from(Guest guest) {
        return new GuestResponse(guest.getGuestId(), guest.getGuestCode(), guest.getFullName(), guest.getPhone(),
                guest.getEmail(), guest.getAddress(), guest.getIdentityType(), guest.getIdentityReference());
    }
}
