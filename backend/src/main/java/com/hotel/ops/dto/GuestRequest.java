package com.hotel.ops.dto;

import com.hotel.ops.model.IdentityType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** guestCode is optional: a code is generated when it is blank. */
public record GuestRequest(
        @Pattern(regexp = "^$|^[A-Za-z0-9-]{3,20}$", message = "Guest code: 3-20 letters, digits or hyphens")
        String guestCode,

        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 100, message = "Full name must be 2-100 characters")
        String fullName,

        @NotBlank(message = "Phone is required")
        @Pattern(regexp = "^\\+?[0-9 ()-]{7,20}$", message = "Phone: 7-20 digits, may include + ( ) - and spaces")
        String phone,

        @Email(message = "Enter a valid email address")
        @Size(max = 120, message = "Email must be at most 120 characters")
        String email,

        @Size(max = 255, message = "Address must be at most 255 characters")
        String address,

        @NotNull(message = "Identity type is required")
        IdentityType identityType,

        @NotBlank(message = "Identity reference is required")
        @Size(max = 50, message = "Identity reference must be at most 50 characters")
        String identityReference) {
}
