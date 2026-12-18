package com.hotel.ops.service;

import static com.hotel.ops.service.Fixtures.TODAY;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hotel.ops.dto.ReservationRequest;
import com.hotel.ops.dto.ReservationResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.InvalidRequestException;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Guest;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.RoomType;
import com.hotel.ops.repository.GuestRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ReservationServiceTest {

    private final ReservationRepository reservations = mock(ReservationRepository.class);
    private final GuestRepository guests = mock(GuestRepository.class);
    private final RoomRepository rooms = mock(RoomRepository.class);
    private final HousekeepingService housekeeping = mock(HousekeepingService.class);
    private final ReservationService service = new ReservationService(reservations, guests, rooms, housekeeping,
            new CodeGenerator(), Fixtures.CLOCK);

    private final RoomType standard = Fixtures.type(1, "2500.00", 2);
    private Room room;
    private final Guest guest = Fixtures.guest(1);

    @BeforeEach
    void setUp() {
        room = Fixtures.room(1, standard, RoomStatus.READY);
        when(guests.findById(1L)).thenReturn(Optional.of(guest));
        when(rooms.findByIdForUpdate(1L)).thenReturn(Optional.of(room));
        when(reservations.save(any(Reservation.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private ReservationRequest request(int inOffset, int outOffset, int guestsCount) {
        return new ReservationRequest(1L, 1L, TODAY.plusDays(inOffset), TODAY.plusDays(outOffset), guestsCount);
    }

    @Test
    void createPricesNightsTimesRateAndConfirms() {
        ReservationResponse created = service.create(request(1, 4, 2));
        assertThat(created.bookingStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(created.nights()).isEqualTo(3);
        assertThat(created.totalAmount()).isEqualByComparingTo(new BigDecimal("7500.00"));
    }

    @Test
    void overlappingActiveReservationIsRejected() {
        when(reservations.countOverlapping(eq(1L), eq(BookingStatus.ACTIVE), any(), any(), anyLong())).thenReturn(1L);
        assertThatThrownBy(() -> service.create(request(1, 3, 1)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already reserved");
        verify(reservations, never()).save(any());
    }

    @Test
    void checkOutMustBeAfterCheckIn() {
        assertThatThrownBy(() -> service.create(request(3, 3, 1))).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void checkInInThePastIsRejected() {
        assertThatThrownBy(() -> service.create(request(-1, 2, 1)))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("past");
    }

    @Test
    void guestCountAboveRoomTypeLimitIsRejected() {
        assertThatThrownBy(() -> service.create(request(1, 2, 3)))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("at most 2");
    }

    @Test
    void outOfServiceRoomCannotBeBooked() {
        room.setRoomStatus(RoomStatus.OUT_OF_SERVICE);
        assertThatThrownBy(() -> service.create(request(1, 2, 1))).isInstanceOf(ConflictException.class);
    }

    @Test
    void checkInMarksRoomOccupied() {
        Reservation r = Fixtures.reservation(5, guest, room, TODAY, TODAY.plusDays(2), BookingStatus.CONFIRMED);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        service.checkIn(5L);
        assertThat(r.getBookingStatus()).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.OCCUPIED);
    }

    @Test
    void checkInIsRejectedWhileRoomIsBeingCleaned() {
        room.setRoomStatus(RoomStatus.CLEANING);
        Reservation r = Fixtures.reservation(5, guest, room, TODAY, TODAY.plusDays(2), BookingStatus.CONFIRMED);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.checkIn(5L)).isInstanceOf(ConflictException.class).hasMessageContaining("cleaned");
        assertThat(r.getBookingStatus()).isEqualTo(BookingStatus.CONFIRMED);
    }

    @Test
    void checkInBeforeArrivalDateIsRejected() {
        Reservation r = Fixtures.reservation(5, guest, room, TODAY.plusDays(1), TODAY.plusDays(2), BookingStatus.CONFIRMED);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.checkIn(5L)).isInstanceOf(ConflictException.class).hasMessageContaining("Too early");
    }

    @Test
    void checkOutSetsRoomCleaningAndCreatesCleaningTask() {
        room.setRoomStatus(RoomStatus.OCCUPIED);
        Reservation r = Fixtures.reservation(5, guest, room, TODAY.minusDays(2), TODAY, BookingStatus.CHECKED_IN);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        service.checkOut(5L);
        assertThat(r.getBookingStatus()).isEqualTo(BookingStatus.CHECKED_OUT);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.CLEANING);
        verify(housekeeping).createOrUpdateCheckoutTask(r);
    }

    @Test
    void onlyConfirmedReservationsCanBeCancelled() {
        Reservation r = Fixtures.reservation(5, guest, room, TODAY, TODAY.plusDays(2), BookingStatus.CHECKED_IN);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.cancel(5L)).isInstanceOf(ConflictException.class);
    }

    @Test
    void onlyCancelledReservationsCanBeDeleted() {
        Reservation r = Fixtures.reservation(5, guest, room, TODAY, TODAY.plusDays(2), BookingStatus.CONFIRMED);
        when(reservations.findDetailedById(5L)).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.delete(5L)).isInstanceOf(ConflictException.class);
        verify(reservations, never()).delete(any());
    }
}
