package com.hotel.ops.dto;

import com.hotel.ops.model.RoomType;
import java.math.BigDecimal;

public record RoomTypeResponse(
        Long roomTypeId,
        String typeName,
        String description,
        BigDecimal baseRate,
        Integer maxOccupancy,
        long roomCount) {

    public static RoomTypeResponse from(RoomType type, long roomCount) {
        return new RoomTypeResponse(type.getRoomTypeId(), type.getTypeName(), type.getDescription(),
                type.getBaseRate(), type.getMaxOccupancy(), roomCount);
    }
}
