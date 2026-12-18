package com.hotel.ops.service;

import com.hotel.ops.dto.DashboardResponse;
import com.hotel.ops.dto.DashboardResponse.BoardRoom;
import com.hotel.ops.dto.DashboardResponse.CleaningRoom;
import com.hotel.ops.dto.ReservationResponse;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.repository.HousekeepingTaskRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private static final int UPCOMING_DAYS = 7;
    private static final int UPCOMING_LIMIT = 8;

    private final RoomRepository rooms;
    private final ReservationRepository reservations;
    private final HousekeepingTaskRepository tasks;
    private final Clock clock;

    public DashboardService(RoomRepository rooms, ReservationRepository reservations,
                            HousekeepingTaskRepository tasks, Clock clock) {
        this.rooms = rooms;
        this.reservations = reservations;
        this.tasks = tasks;
        this.clock = clock;
    }

    public DashboardResponse summary() {
        LocalDate today = LocalDate.now(clock);
        List<Room> activeRooms = rooms.findAllWithType().stream().filter(Room::isActive).toList();
        List<Reservation> live = reservations.findDetailedByStatuses(BookingStatus.ACTIVE);
        List<HousekeepingTask> openTasks = tasks.findDetailedByStatuses(TaskStatus.OPEN);

        int occupied = countRooms(activeRooms, RoomStatus.OCCUPIED);
        int ready = countRooms(activeRooms, RoomStatus.READY);
        int cleaning = countRooms(activeRooms, RoomStatus.CLEANING);
        int outOfService = countRooms(activeRooms, RoomStatus.OUT_OF_SERVICE);
        int sellable = activeRooms.size() - outOfService;
        double occupancy = sellable == 0 ? 0.0 : Math.round(occupied * 1000.0 / sellable) / 10.0;

        List<ReservationResponse> arrivals = live.stream()
                .filter(r -> r.getBookingStatus() == BookingStatus.CONFIRMED && r.getCheckInDate().equals(today))
                .map(ReservationResponse::from).toList();
        List<ReservationResponse> departures = live.stream()
                .filter(r -> r.getBookingStatus() == BookingStatus.CHECKED_IN && r.getCheckOutDate().equals(today))
                .map(ReservationResponse::from).toList();
        // Delayed: guests who should already have left, and bookings whose arrival day has passed without check-in.
        List<ReservationResponse> delayed = live.stream()
                .filter(r -> (r.getBookingStatus() == BookingStatus.CHECKED_IN && r.getCheckOutDate().isBefore(today))
                        || (r.getBookingStatus() == BookingStatus.CONFIRMED && r.getCheckInDate().isBefore(today)))
                .map(ReservationResponse::from).toList();
        List<ReservationResponse> upcoming = live.stream()
                .filter(r -> r.getBookingStatus() == BookingStatus.CONFIRMED
                        && r.getCheckInDate().isAfter(today)
                        && !r.getCheckInDate().isAfter(today.plusDays(UPCOMING_DAYS)))
                .limit(UPCOMING_LIMIT)
                .map(ReservationResponse::from).toList();

        int pending = (int) openTasks.stream().filter(t -> t.getTaskStatus() == TaskStatus.PENDING).count();
        int inProgress = (int) openTasks.stream().filter(t -> t.getTaskStatus() == TaskStatus.IN_PROGRESS).count();
        int overdue = (int) openTasks.stream().filter(t -> t.getTaskDate().isBefore(today)).count();

        Map<Long, List<HousekeepingTask>> tasksByRoom = new HashMap<>();
        for (HousekeepingTask t : openTasks) {
            tasksByRoom.computeIfAbsent(t.getRoom().getRoomId(), key -> new ArrayList<>()).add(t);
        }
        List<CleaningRoom> toClean = activeRooms.stream()
                .filter(r -> r.getRoomStatus() == RoomStatus.CLEANING)
                .map(r -> {
                    List<HousekeepingTask> roomTasks = tasksByRoom.getOrDefault(r.getRoomId(), List.of());
                    String assignee = roomTasks.stream().map(HousekeepingTask::getAssignedTo)
                            .filter(Objects::nonNull).findFirst().orElse(null);
                    return new CleaningRoom(r.getRoomId(), r.getRoomNumber(), r.getFloor(),
                            r.getRoomType().getTypeName(), roomTasks.size(), assignee);
                })
                .toList();

        Map<Long, Reservation> inHouse = new HashMap<>();
        for (Reservation r : live) {
            if (r.getBookingStatus() == BookingStatus.CHECKED_IN) {
                inHouse.put(r.getRoom().getRoomId(), r);
            }
        }
        List<BoardRoom> board = activeRooms.stream().map(r -> {
            Reservation stay = inHouse.get(r.getRoomId());
            return new BoardRoom(r.getRoomId(), r.getRoomNumber(), r.getFloor(), r.getRoomType().getTypeName(),
                    r.getRoomStatus(),
                    stay == null ? null : stay.getGuest().getFullName(),
                    stay == null ? null : stay.getCheckOutDate());
        }).toList();

        return new DashboardResponse(today, activeRooms.size(), occupied, ready, cleaning, outOfService, occupancy,
                pending, inProgress, overdue, arrivals, departures, delayed, upcoming, toClean, board);
    }

    private int countRooms(List<Room> list, RoomStatus status) {
        return (int) list.stream().filter(r -> r.getRoomStatus() == status).count();
    }
}
