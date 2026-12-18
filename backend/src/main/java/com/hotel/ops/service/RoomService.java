package com.hotel.ops.service;

import com.hotel.ops.dto.RoomRequest;
import com.hotel.ops.dto.RoomResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.InvalidRequestException;
import com.hotel.ops.exception.NotFoundException;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.RoomType;
import com.hotel.ops.repository.HousekeepingTaskRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import com.hotel.ops.repository.RoomTypeRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class RoomService {

    /** Same limit as the longest bookable stay. */
    private static final int MAX_SEARCH_NIGHTS = 60;

    private final RoomRepository rooms;
    private final RoomTypeRepository roomTypes;
    private final ReservationRepository reservations;
    private final HousekeepingTaskRepository tasks;
    private final Clock clock;

    public RoomService(RoomRepository rooms, RoomTypeRepository roomTypes, ReservationRepository reservations,
                       HousekeepingTaskRepository tasks, Clock clock) {
        this.rooms = rooms;
        this.roomTypes = roomTypes;
        this.reservations = reservations;
        this.tasks = tasks;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RoomResponse> search(String q, RoomStatus status, Long roomTypeId, Boolean active) {
        String needle = Text.norm(q);
        return rooms.findAllWithType().stream()
                .filter(r -> status == null || r.getRoomStatus() == status)
                .filter(r -> roomTypeId == null || r.getRoomType().getRoomTypeId().equals(roomTypeId))
                .filter(r -> active == null || r.isActive() == active.booleanValue())
                .filter(r -> needle.isEmpty() || Text.contains(r.getRoomNumber(), needle)
                        || Text.contains(r.getRoomType().getTypeName(), needle))
                .map(RoomResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public RoomResponse get(Long id) {
        return RoomResponse.from(find(id));
    }

    /**
     * Availability is calculated from overlapping CONFIRMED / CHECKED_IN reservations, not from roomStatus.
     * Only rooms that are retired (inactive) or OUT_OF_SERVICE are excluded by flag, because they have no end date.
     * A room that is OCCUPIED or CLEANING today can still be free for a later range.
     */
    @Transactional(readOnly = true)
    public List<RoomResponse> availability(LocalDate from, LocalDate to, Long roomTypeId, Integer guests,
                                           Long excludeReservationId) {
        if (!to.isAfter(from)) {
            throw new InvalidRequestException("to", "'to' must be after 'from'");
        }
        if (java.time.temporal.ChronoUnit.DAYS.between(from, to) > MAX_SEARCH_NIGHTS) {
            throw new InvalidRequestException("to", "Search at most " + MAX_SEARCH_NIGHTS + " nights at a time");
        }
        long excludeId = excludeReservationId == null ? -1L : excludeReservationId;
        Set<Long> busy = new HashSet<>(reservations.findBusyRoomIds(BookingStatus.ACTIVE, from, to, excludeId));
        return rooms.findAllWithType().stream()
                .filter(Room::isActive)
                .filter(r -> r.getRoomStatus() != RoomStatus.OUT_OF_SERVICE)
                .filter(r -> !busy.contains(r.getRoomId()))
                .filter(r -> roomTypeId == null || r.getRoomType().getRoomTypeId().equals(roomTypeId))
                .filter(r -> guests == null || r.getRoomType().getMaxOccupancy() >= guests)
                .map(RoomResponse::from)
                .toList();
    }

    public RoomResponse create(RoomRequest request) {
        String number = request.roomNumber().trim();
        if (rooms.existsByRoomNumberIgnoreCase(number)) {
            throw new ConflictException("roomNumber", "Room " + number + " already exists");
        }
        RoomType type = findType(request.roomTypeId());
        RoomStatus status = request.roomStatus() == null ? RoomStatus.READY : request.roomStatus();
        if (status == RoomStatus.OCCUPIED) {
            throw new InvalidRequestException("roomStatus", "A room becomes OCCUPIED only through check-in");
        }
        Room room = new Room();
        room.setRoomNumber(number);
        room.setFloor(request.floor());
        room.setRoomType(type);
        room.setRoomStatus(status);
        room.setActive(request.active() == null || request.active());
        return RoomResponse.from(rooms.save(room));
    }

    public RoomResponse update(Long id, RoomRequest request) {
        Room room = find(id);
        String number = request.roomNumber().trim();
        if (rooms.existsByRoomNumberIgnoreCaseAndRoomIdNot(number, id)) {
            throw new ConflictException("roomNumber", "Room " + number + " already exists");
        }
        if (request.roomStatus() != null && request.roomStatus() != room.getRoomStatus()) {
            changeStatus(room, request.roomStatus());
        }
        if (request.active() != null && request.active() != room.isActive()) {
            if (!request.active()) {
                assertCanDeactivate(room);
            }
            room.setActive(request.active());
        }
        room.setRoomNumber(number);
        room.setFloor(request.floor());
        if (!room.getRoomType().getRoomTypeId().equals(request.roomTypeId())) {
            room.setRoomType(findType(request.roomTypeId()));
        }
        return RoomResponse.from(room);
    }

    public void delete(Long id) {
        Room room = rooms.findById(id).orElseThrow(() -> new NotFoundException("Room " + id + " not found"));
        if (reservations.countByRoom_RoomId(id) > 0 || tasks.countByRoom_RoomId(id) > 0) {
            throw new ConflictException("Room " + room.getRoomNumber()
                    + " has reservation or housekeeping history and cannot be deleted. Deactivate it instead");
        }
        rooms.delete(room);
    }

    private void changeStatus(Room room, RoomStatus newStatus) {
        if (room.getRoomStatus() == RoomStatus.OCCUPIED) {
            throw new ConflictException("roomStatus",
                    "Room " + room.getRoomNumber() + " is occupied. Check the guest out first");
        }
        if (newStatus == RoomStatus.OCCUPIED) {
            throw new InvalidRequestException("roomStatus", "A room becomes OCCUPIED only through check-in");
        }
        room.setRoomStatus(newStatus);
    }

    private void assertCanDeactivate(Room room) {
        LocalDate today = LocalDate.now(clock);
        boolean hasLiveBookings = room.getRoomStatus() == RoomStatus.OCCUPIED
                || reservations.existsByRoom_RoomIdAndBookingStatusInAndCheckOutDateAfter(
                        room.getRoomId(), BookingStatus.ACTIVE, today);
        if (hasLiveBookings) {
            throw new ConflictException("active", "Room " + room.getRoomNumber()
                    + " has a guest or upcoming reservations. Cancel or move them before deactivating");
        }
    }

    private Room find(Long id) {
        return rooms.findByIdWithType(id).orElseThrow(() -> new NotFoundException("Room " + id + " not found"));
    }

    private RoomType findType(Long id) {
        return roomTypes.findById(id)
                .orElseThrow(() -> new InvalidRequestException("roomTypeId", "Room type " + id + " does not exist"));
    }
}
