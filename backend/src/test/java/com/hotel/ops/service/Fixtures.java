package com.hotel.ops.service;

import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Guest;
import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.IdentityType;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.RoomType;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.model.TaskType;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.test.util.ReflectionTestUtils;

/** Builders for unit tests. "Today" is fixed so date rules are deterministic. */
final class Fixtures {

    static final LocalDate TODAY = LocalDate.of(2026, 12, 18);
    static final Clock CLOCK = Clock.fixed(TODAY.atStartOfDay(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault());

    private Fixtures() {
    }

    static RoomType type(long id, String rate, int maxOccupancy) {
        RoomType t = new RoomType();
        ReflectionTestUtils.setField(t, "roomTypeId", id);
        t.setTypeName("Type " + id);
        t.setBaseRate(new BigDecimal(rate));
        t.setMaxOccupancy(maxOccupancy);
        return t;
    }

    static Room room(long id, RoomType type, RoomStatus status) {
        Room r = new Room();
        ReflectionTestUtils.setField(r, "roomId", id);
        r.setRoomNumber(String.valueOf(100 + id));
        r.setFloor(1);
        r.setRoomType(type);
        r.setRoomStatus(status);
        r.setActive(true);
        return r;
    }

    static Guest guest(long id) {
        Guest g = new Guest();
        ReflectionTestUtils.setField(g, "guestId", id);
        g.setGuestCode("G-" + id);
        g.setFullName("Guest " + id);
        g.setPhone("9000000000");
        g.setIdentityType(IdentityType.PASSPORT);
        g.setIdentityReference("X" + id);
        return g;
    }

    static Reservation reservation(long id, Guest guest, Room room, LocalDate in, LocalDate out, BookingStatus status) {
        Reservation r = new Reservation();
        ReflectionTestUtils.setField(r, "reservationId", id);
        r.setReservationNumber("RSV-" + id);
        r.setGuest(guest);
        r.setRoom(room);
        r.setCheckInDate(in);
        r.setCheckOutDate(out);
        r.setGuestCount(1);
        r.setBookingStatus(status);
        r.setTotalAmount(BigDecimal.ZERO);
        return r;
    }

    static HousekeepingTask task(long id, Room room, TaskStatus status) {
        HousekeepingTask t = new HousekeepingTask();
        ReflectionTestUtils.setField(t, "taskId", id);
        t.setRoom(room);
        t.setTaskDate(TODAY);
        t.setTaskType(TaskType.DAILY_CLEANING);
        t.setTaskStatus(status);
        return t;
    }
}
