package com.hotel.ops.dto;

import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Reservation;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public record ReservationResponse(
        Long reservationId,
        String reservationNumber,
        Long guestId,
        String guestName,
        String guestCode,
        Long roomId,
        String roomNumber,
        String typeName,
        LocalDate checkInDate,
        LocalDate checkOutDate,
        int nights,
        Integer guestCount,
        BookingStatus bookingStatus,
        BigDecimal totalAmount) {

    public static ReservationResponse from(Reservation r) {
        int nights = (int) ChronoUnit.DAYS.between(r.getCheckInDate(), r.getCheckOutDate());
        return new ReservationResponse(r.getReservationId(), r.getReservationNumber(),
                r.getGuest().getGuestId(), r.getGuest().getFullName(), r.getGuest().getGuestCode(),
                r.getRoom().getRoomId(), r.getRoom().getRoomNumber(), r.getRoom().getRoomType().getTypeName(),
                r.getCheckInDate(), r.getCheckOutDate(), nights, r.getGuestCount(),
                r.getBookingStatus(), r.getTotalAmount());
    }
}
