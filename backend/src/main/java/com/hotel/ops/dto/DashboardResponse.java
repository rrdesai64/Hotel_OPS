package com.hotel.ops.dto;

import com.hotel.ops.model.RoomStatus;
import java.time.LocalDate;
import java.util.List;

public record DashboardResponse(
        LocalDate today,
        int totalRooms,
        int occupiedRooms,
        int readyRooms,
        int cleaningRooms,
        int outOfServiceRooms,
        double occupancyPercent,
        int pendingTasks,
        int inProgressTasks,
        int overdueTasks,
        List<ReservationResponse> arrivalsToday,
        List<ReservationResponse> departuresToday,
        List<ReservationResponse> delayedReservations,
        List<ReservationResponse> upcomingArrivals,
        List<CleaningRoom> roomsRequiringCleaning,
        List<BoardRoom> roomBoard) {

    /** A room in CLEANING status with its open housekeeping work. */
    public record CleaningRoom(Long roomId, String roomNumber, Integer floor, String typeName,
                               int openTasks, String assignedTo) {
    }

    /** One tile of the room board: status plus the current guest when occupied. */
    public record BoardRoom(Long roomId, String roomNumber, Integer floor, String typeName,
                            RoomStatus roomStatus, String occupant, LocalDate checkOutDate) {
    }
}
