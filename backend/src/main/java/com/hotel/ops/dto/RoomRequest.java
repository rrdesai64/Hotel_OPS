package com.hotel.ops.dto;

import com.hotel.ops.model.RoomStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** roomStatus and active are optional: on create they default to READY and true, on update null means "unchanged". */
public record RoomRequest(
        @NotBlank(message = "Room number is required")
        @Pattern(regexp = "^[A-Za-z0-9-]{1,10}$", message = "Room number: 1-10 letters, digits or hyphens")
        String roomNumber,

        @NotNull(message = "Floor is required")
        @Min(value = 0, message = "Floor must be 0 or higher")
        @Max(value = 100, message = "Floor must be 100 or lower")
        Integer floor,

        @NotNull(message = "Room type is required")
        Long roomTypeId,

        RoomStatus roomStatus,

        Boolean active) {
}
