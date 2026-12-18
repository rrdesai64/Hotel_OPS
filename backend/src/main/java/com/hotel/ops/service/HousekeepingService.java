package com.hotel.ops.service;

import com.hotel.ops.dto.TaskRequest;
import com.hotel.ops.dto.TaskResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.InvalidRequestException;
import com.hotel.ops.exception.NotFoundException;
import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.model.TaskType;
import com.hotel.ops.repository.HousekeepingTaskRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class HousekeepingService {

    private final HousekeepingTaskRepository tasks;
    private final RoomRepository rooms;
    private final ReservationRepository reservations;
    private final Clock clock;

    public HousekeepingService(HousekeepingTaskRepository tasks, RoomRepository rooms,
                               ReservationRepository reservations, Clock clock) {
        this.tasks = tasks;
        this.rooms = rooms;
        this.reservations = reservations;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> search(String q, TaskStatus status, Long roomId, Long reservationId,
                                     LocalDate date, String assignedTo) {
        String needle = Text.norm(q);
        String assignee = Text.norm(assignedTo);
        LocalDate today = LocalDate.now(clock);
        return tasks.findAllDetailed().stream()
                .filter(t -> status == null || t.getTaskStatus() == status)
                .filter(t -> roomId == null || t.getRoom().getRoomId().equals(roomId))
                .filter(t -> reservationId == null
                        || (t.getReservation() != null && t.getReservation().getReservationId().equals(reservationId)))
                .filter(t -> date == null || t.getTaskDate().equals(date))
                .filter(t -> assignee.isEmpty() || assignee.equals(Text.norm(t.getAssignedTo())))
                .filter(t -> needle.isEmpty() || Text.contains(t.getRoom().getRoomNumber(), needle)
                        || Text.contains(t.getAssignedTo(), needle)
                        || Text.contains(t.getRemarks(), needle)
                        || Text.contains(t.getTaskType().name(), needle))
                .map(t -> TaskResponse.from(t, today))
                .toList();
    }

    @Transactional(readOnly = true)
    public TaskResponse get(Long id) {
        return toResponse(find(id));
    }

    public TaskResponse create(TaskRequest request) {
        Room room = findRoom(request.roomId());
        HousekeepingTask task = new HousekeepingTask();
        task.setRoom(room);
        task.setReservation(resolveReservation(request.reservationId(), room));
        task.setTaskStatus(TaskStatus.PENDING);
        apply(task, request);
        return toResponse(tasks.save(task));
    }

    public TaskResponse update(Long id, TaskRequest request) {
        HousekeepingTask task = find(id);
        if (task.getTaskStatus() == TaskStatus.COMPLETED) {
            throw new ConflictException("A completed task cannot be modified");
        }
        if (!task.getRoom().getRoomId().equals(request.roomId())) {
            if (task.getTaskStatus() != TaskStatus.PENDING) {
                throw new ConflictException("roomId", "The room can only be changed while the task is PENDING");
            }
            task.setRoom(findRoom(request.roomId()));
        }
        task.setReservation(resolveReservation(request.reservationId(), task.getRoom()));
        apply(task, request);
        if (request.taskStatus() != null && request.taskStatus() != task.getTaskStatus()) {
            transition(task, request.taskStatus());
        }
        return toResponse(task);
    }

    public TaskResponse start(Long id) {
        HousekeepingTask task = find(id);
        transition(task, TaskStatus.IN_PROGRESS);
        return toResponse(task);
    }

    public TaskResponse complete(Long id) {
        HousekeepingTask task = find(id);
        transition(task, TaskStatus.COMPLETED);
        return toResponse(task);
    }

    public void delete(Long id) {
        HousekeepingTask task = find(id);
        if (task.getTaskStatus() != TaskStatus.PENDING) {
            throw new ConflictException("Only PENDING tasks can be deleted (this one is "
                    + task.getTaskStatus() + ")");
        }
        tasks.delete(task);
    }

    /**
     * Called by check-out. Creates a CHECKOUT_CLEANING task for the room, or, when the room already has an open
     * task, upgrades that task to CHECKOUT_CLEANING and links it to the reservation.
     */
    public HousekeepingTask createOrUpdateCheckoutTask(Reservation reservation) {
        Room room = reservation.getRoom();
        Optional<HousekeepingTask> open = tasks.findFirstByRoom_RoomIdAndTaskStatusInOrderByTaskIdDesc(
                room.getRoomId(), TaskStatus.OPEN);
        HousekeepingTask task;
        if (open.isPresent()) {
            task = open.get();
        } else {
            task = new HousekeepingTask();
            task.setRoom(room);
            task.setTaskStatus(TaskStatus.PENDING);
            task.setTaskDate(LocalDate.now(clock));
        }
        task.setTaskType(TaskType.CHECKOUT_CLEANING);
        task.setReservation(reservation);
        if (task.getRemarks() == null) {
            task.setRemarks("Turnover after check-out of " + reservation.getReservationNumber());
        }
        return tasks.save(task);
    }

    /**
     * Forward-only workflow: PENDING -> IN_PROGRESS -> COMPLETED (PENDING -> COMPLETED is allowed).
     * Starting work on a READY room marks it CLEANING. Completing the last open task on a CLEANING room makes it READY.
     * OCCUPIED and OUT_OF_SERVICE rooms are never changed by housekeeping.
     */
    private void transition(HousekeepingTask task, TaskStatus target) {
        TaskStatus current = task.getTaskStatus();
        if (target == current) {
            return;
        }
        if (current == TaskStatus.COMPLETED) {
            throw new ConflictException("A completed task cannot be changed");
        }
        if (target == TaskStatus.PENDING) {
            throw new ConflictException("taskStatus", "A task cannot be moved back to PENDING");
        }
        Room room = task.getRoom();
        task.setTaskStatus(target);
        if (target == TaskStatus.IN_PROGRESS && room.getRoomStatus() == RoomStatus.READY) {
            room.setRoomStatus(RoomStatus.CLEANING);
        }
        if (target == TaskStatus.COMPLETED && room.getRoomStatus() == RoomStatus.CLEANING) {
            long stillOpen = tasks.countOpenForRoom(room.getRoomId(), TaskStatus.OPEN, task.getTaskId());
            if (stillOpen == 0) {
                room.setRoomStatus(RoomStatus.READY);
            }
        }
    }

    private void apply(HousekeepingTask task, TaskRequest request) {
        task.setTaskDate(request.taskDate());
        task.setTaskType(request.taskType());
        task.setAssignedTo(Text.blankToNull(request.assignedTo()));
        task.setRemarks(Text.blankToNull(request.remarks()));
    }

    private Reservation resolveReservation(Long reservationId, Room room) {
        if (reservationId == null) {
            return null;
        }
        Reservation reservation = reservations.findById(reservationId).orElseThrow(
                () -> new InvalidRequestException("reservationId", "Reservation " + reservationId + " does not exist"));
        if (!reservation.getRoom().getRoomId().equals(room.getRoomId())) {
            throw new InvalidRequestException("reservationId",
                    "Reservation " + reservation.getReservationNumber() + " belongs to a different room");
        }
        return reservation;
    }

    private Room findRoom(Long id) {
        return rooms.findById(id)
                .orElseThrow(() -> new InvalidRequestException("roomId", "Room " + id + " does not exist"));
    }

    private HousekeepingTask find(Long id) {
        return tasks.findDetailedById(id).orElseThrow(() -> new NotFoundException("Task " + id + " not found"));
    }

    private TaskResponse toResponse(HousekeepingTask task) {
        return TaskResponse.from(task, LocalDate.now(clock));
    }
}
