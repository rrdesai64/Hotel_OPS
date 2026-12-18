package com.hotel.ops.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record RoomTypeRequest(
        @NotBlank(message = "Type name is required")
        @Size(max = 60, message = "Type name must be at most 60 characters")
        String typeName,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        @NotNull(message = "Base rate is required")
        @DecimalMin(value = "0.01", message = "Base rate must be greater than 0")
        @Digits(integer = 8, fraction = 2, message = "Base rate allows up to 8 digits and 2 decimals")
        BigDecimal baseRate,

        @NotNull(message = "Maximum occupancy is required")
        @Min(value = 1, message = "Maximum occupancy must be at least 1")
        @Max(value = 10, message = "Maximum occupancy must be at most 10")
        Integer maxOccupancy) {
}
