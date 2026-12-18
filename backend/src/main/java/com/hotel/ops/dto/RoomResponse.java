package com.hotel.ops.dto;

import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import java.math.BigDecimal;

public record RoomResponse(
        Long roomId,
        String roomNumber,
        Integer floor,
        Long roomTypeId,
        String typeName,
        BigDecimal baseRate,
        Integer maxOccupancy,
        RoomStatus roomStatus,
        boolean active) {

    public static RoomResponse from(Room room) {
        return new RoomResponse(room.getRoomId(), room.getRoomNumber(), room.getFloor(),
                room.getRoomType().getRoomTypeId(), room.getRoomType().getTypeName(),
                room.getRoomType().getBaseRate(), room.getRoomType().getMaxOccupancy(),
                room.getRoomStatus(), room.isActive());
    }
}
