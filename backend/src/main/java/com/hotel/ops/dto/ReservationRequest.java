package com.hotel.ops.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

/** The total amount is never accepted from the client: the server computes nights x room type base rate. */
public record ReservationRequest(
        @NotNull(message = "Guest is required")
        Long guestId,

        @NotNull(message = "Room is required")
        Long roomId,

        @NotNull(message = "Check-in date is required")
        LocalDate checkInDate,

        @NotNull(message = "Check-out date is required")
        LocalDate checkOutDate,

        @NotNull(message = "Guest count is required")
        @Min(value = 1, message = "At least 1 guest is required")
        @Max(value = 10, message = "Guest count must be at most 10")
        Integer guestCount) {
}
