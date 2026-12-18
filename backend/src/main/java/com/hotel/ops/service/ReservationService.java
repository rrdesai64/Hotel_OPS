package com.hotel.ops.service;

import com.hotel.ops.dto.ReservationRequest;
import com.hotel.ops.dto.ReservationResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.InvalidRequestException;
import com.hotel.ops.exception.NotFoundException;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Guest;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.repository.GuestRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ReservationService {

    private static final int MAX_NIGHTS = 60;
    private static final long NO_EXCLUSION = -1L;

    private final ReservationRepository reservations;
    private final GuestRepository guests;
    private final RoomRepository rooms;
    private final HousekeepingService housekeeping;
    private final CodeGenerator codes;
    private final Clock clock;

    public ReservationService(ReservationRepository reservations, GuestRepository guests, RoomRepository rooms,
                              HousekeepingService housekeeping, CodeGenerator codes, Clock clock) {
        this.reservations = reservations;
        this.guests = guests;
        this.rooms = rooms;
        this.housekeeping = housekeeping;
        this.codes = codes;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> search(String q, BookingStatus status, Long guestId, Long roomId) {
        String needle = Text.norm(q);
        return reservations.findAllDetailed().stream()
                .filter(r -> status == null || r.getBookingStatus() == status)
                .filter(r -> guestId == null || r.getGuest().getGuestId().equals(guestId))
                .filter(r -> roomId == null || r.getRoom().getRoomId().equals(roomId))
                .filter(r -> needle.isEmpty()
                        || Text.contains(r.getReservationNumber(), needle)
                        || Text.contains(r.getGuest().getFullName(), needle)
                        || Text.contains(r.getGuest().getGuestCode(), needle)
                        || Text.contains(r.getRoom().getRoomNumber(), needle))
                .map(ReservationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReservationResponse get(Long id) {
        return ReservationResponse.from(find(id));
    }

    public ReservationResponse create(ReservationRequest request) {
        Guest guest = guests.findById(request.guestId()).orElseThrow(
                () -> new InvalidRequestException("guestId", "Guest " + request.guestId() + " does not exist"));
        Room room = lockRoom(request.roomId());
        validateStay(request.checkInDate(), request.checkOutDate(), true);
        validateRoomForBooking(room, request.guestCount());
        assertNoOverlap(room, request.checkInDate(), request.checkOutDate(), NO_EXCLUSION);

        Reservation reservation = new Reservation();
        reservation.setReservationNumber(codes.reservationNumber(reservations::existsByReservationNumber));
        reservation.setGuest(guest);
        reservation.setRoom(room);
        reservation.setCheckInDate(request.checkInDate());
        reservation.setCheckOutDate(request.checkOutDate());
        reservation.setGuestCount(request.guestCount());
        reservation.setBookingStatus(BookingStatus.CONFIRMED);
        reservation.setTotalAmount(price(room, request.checkInDate(), request.checkOutDate()));
        return ReservationResponse.from(reservations.save(reservation));
    }

    /**
     * CONFIRMED: guest, room, dates and guest count may all change.
     * CHECKED_IN: only the check-out date (extend / shorten) and guest count may change.
     * CHECKED_OUT and CANCELLED reservations are read-only.
     */
    public ReservationResponse update(Long id, ReservationRequest request) {
        Reservation reservation = find(id);
        BookingStatus status = reservation.getBookingStatus();
        if (status == BookingStatus.CHECKED_OUT || status == BookingStatus.CANCELLED) {
            throw new ConflictException("A " + status + " reservation cannot be modified");
        }
        LocalDate today = LocalDate.now(clock);

        if (status == BookingStatus.CHECKED_IN) {
            boolean identityChanged = !reservation.getGuest().getGuestId().equals(request.guestId())
                    || !reservation.getRoom().getRoomId().equals(request.roomId())
                    || !reservation.getCheckInDate().equals(request.checkInDate());
            if (identityChanged) {
                throw new ConflictException("After check-in only the check-out date and guest count can be changed");
            }
            validateStay(reservation.getCheckInDate(), request.checkOutDate(), false);
            if (request.checkOutDate().isBefore(today)) {
                throw new InvalidRequestException("checkOutDate", "Check-out date cannot be before today");
            }
            Room room = lockRoom(reservation.getRoom().getRoomId());
            validateGuestCount(room, request.guestCount());
            assertNoOverlap(room, reservation.getCheckInDate(), request.checkOutDate(), reservation.getReservationId());
            reservation.setCheckOutDate(request.checkOutDate());
            reservation.setGuestCount(request.guestCount());
            reservation.setTotalAmount(price(room, reservation.getCheckInDate(), request.checkOutDate()));
            return ReservationResponse.from(reservation);
        }

        Guest guest = guests.findById(request.guestId()).orElseThrow(
                () -> new InvalidRequestException("guestId", "Guest " + request.guestId() + " does not exist"));
        Room room = lockRoom(request.roomId());
        boolean checkInChanged = !reservation.getCheckInDate().equals(request.checkInDate());
        validateStay(request.checkInDate(), request.checkOutDate(), checkInChanged);
        validateRoomForBooking(room, request.guestCount());
        assertNoOverlap(room, request.checkInDate(), request.checkOutDate(), reservation.getReservationId());

        reservation.setGuest(guest);
        reservation.setRoom(room);
        reservation.setCheckInDate(request.checkInDate());
        reservation.setCheckOutDate(request.checkOutDate());
        reservation.setGuestCount(request.guestCount());
        reservation.setTotalAmount(price(room, request.checkInDate(), request.checkOutDate()));
        return ReservationResponse.from(reservation);
    }

    /** CONFIRMED -> CHECKED_IN; the room must be READY and the stay must have started and not ended. */
    public ReservationResponse checkIn(Long id) {
        Reservation reservation = find(id);
        if (reservation.getBookingStatus() != BookingStatus.CONFIRMED) {
            throw new ConflictException("Only CONFIRMED reservations can be checked in (this one is "
                    + reservation.getBookingStatus() + ")");
        }
        LocalDate today = LocalDate.now(clock);
        if (today.isBefore(reservation.getCheckInDate())) {
            throw new ConflictException("Too early to check in: arrival date is " + reservation.getCheckInDate());
        }
        if (!today.isBefore(reservation.getCheckOutDate())) {
            throw new ConflictException("The stay has already ended. Cancel the reservation instead");
        }
        Room room = lockRoom(reservation.getRoom().getRoomId());
        String number = room.getRoomNumber();
        if (!room.isActive() || room.getRoomStatus() == RoomStatus.OUT_OF_SERVICE) {
            throw new ConflictException("Room " + number + " is out of service");
        }
        if (room.getRoomStatus() == RoomStatus.OCCUPIED) {
            throw new ConflictException("Room " + number + " is still occupied");
        }
        if (room.getRoomStatus() == RoomStatus.CLEANING) {
            throw new ConflictException("Room " + number + " is being cleaned and is not ready yet");
        }
        room.setRoomStatus(RoomStatus.OCCUPIED);
        reservation.setBookingStatus(BookingStatus.CHECKED_IN);
        return ReservationResponse.from(reservation);
    }

    /** CHECKED_IN -> CHECKED_OUT; the room becomes CLEANING and a checkout cleaning task is created or updated. */
    public ReservationResponse checkOut(Long id) {
        Reservation reservation = find(id);
        if (reservation.getBookingStatus() != BookingStatus.CHECKED_IN) {
            throw new ConflictException("Only CHECKED_IN reservations can be checked out (this one is "
                    + reservation.getBookingStatus() + ")");
        }
        Room room = lockRoom(reservation.getRoom().getRoomId());
        reservation.setBookingStatus(BookingStatus.CHECKED_OUT);
        room.setRoomStatus(RoomStatus.CLEANING);
        housekeeping.createOrUpdateCheckoutTask(reservation);
        return ReservationResponse.from(reservation);
    }

    /** CONFIRMED -> CANCELLED. The record is kept; the room is released because CANCELLED is not an active status. */
    public ReservationResponse cancel(Long id) {
        Reservation reservation = find(id);
        if (reservation.getBookingStatus() != BookingStatus.CONFIRMED) {
            throw new ConflictException("Only CONFIRMED reservations can be cancelled (this one is "
                    + reservation.getBookingStatus() + ")");
        }
        reservation.setBookingStatus(BookingStatus.CANCELLED);
        return ReservationResponse.from(reservation);
    }

    /** Hard delete is limited to CANCELLED reservations; everything else is history. */
    public void delete(Long id) {
        Reservation reservation = find(id);
        if (reservation.getBookingStatus() != BookingStatus.CANCELLED) {
            throw new ConflictException("Only CANCELLED reservations can be deleted. Cancel this one first"
                    + " (current status: " + reservation.getBookingStatus() + ")");
        }
        reservations.delete(reservation);
    }

    // ---------- rules ----------

    private void validateStay(LocalDate checkIn, LocalDate checkOut, boolean rejectPastCheckIn) {
        if (!checkOut.isAfter(checkIn)) {
            throw new InvalidRequestException("checkOutDate", "Check-out date must be after the check-in date");
        }
        if (rejectPastCheckIn && checkIn.isBefore(LocalDate.now(clock))) {
            throw new InvalidRequestException("checkInDate", "Check-in date cannot be in the past");
        }
        if (ChronoUnit.DAYS.between(checkIn, checkOut) > MAX_NIGHTS) {
            throw new InvalidRequestException("checkOutDate", "A stay cannot exceed " + MAX_NIGHTS + " nights");
        }
    }

    private void validateRoomForBooking(Room room, int guestCount) {
        if (!room.isActive()) {
            throw new ConflictException("roomId", "Room " + room.getRoomNumber() + " is inactive");
        }
        if (room.getRoomStatus() == RoomStatus.OUT_OF_SERVICE) {
            throw new ConflictException("roomId", "Room " + room.getRoomNumber() + " is out of service");
        }
        validateGuestCount(room, guestCount);
    }

    private void validateGuestCount(Room room, int guestCount) {
        int max = room.getRoomType().getMaxOccupancy();
        if (guestCount > max) {
            throw new InvalidRequestException("guestCount", room.getRoomType().getTypeName()
                    + " rooms sleep at most " + max + " guest(s)");
        }
    }

    private void assertNoOverlap(Room room, LocalDate checkIn, LocalDate checkOut, long excludeId) {
        long clashes = reservations.countOverlapping(room.getRoomId(), BookingStatus.ACTIVE, checkIn, checkOut, excludeId);
        if (clashes > 0) {
            throw new ConflictException("roomId", "Room " + room.getRoomNumber()
                    + " is already reserved for part of " + checkIn + " to " + checkOut);
        }
    }

    private BigDecimal price(Room room, LocalDate checkIn, LocalDate checkOut) {
        long nights = ChronoUnit.DAYS.between(checkIn, checkOut);
        return room.getRoomType().getBaseRate().multiply(BigDecimal.valueOf(nights)).setScale(2, RoundingMode.HALF_UP);
    }

    private Room lockRoom(Long roomId) {
        return rooms.findByIdForUpdate(roomId)
                .orElseThrow(() -> new InvalidRequestException("roomId", "Room " + roomId + " does not exist"));
    }

    private Reservation find(Long id) {
        return reservations.findDetailedById(id)
                .orElseThrow(() -> new NotFoundException("Reservation " + id + " not found"));
    }
}
