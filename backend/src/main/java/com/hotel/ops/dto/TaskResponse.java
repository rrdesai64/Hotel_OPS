package com.hotel.ops.dto;

import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.model.TaskType;
import java.time.LocalDate;

public record TaskResponse(
        Long taskId,
        Long roomId,
        String roomNumber,
        RoomStatus roomStatus,
        Long reservationId,
        String reservationNumber,
        LocalDate taskDate,
        TaskType taskType,
        String assignedTo,
        TaskStatus taskStatus,
        String remarks,
        boolean overdue) {

    public static TaskResponse from(HousekeepingTask t, LocalDate today) {
        boolean overdue = TaskStatus.OPEN.contains(t.getTaskStatus()) && t.getTaskDate().isBefore(today);
        return new TaskResponse(t.getTaskId(), t.getRoom().getRoomId(), t.getRoom().getRoomNumber(),
                t.getRoom().getRoomStatus(),
                t.getReservation() == null ? null : t.getReservation().getReservationId(),
                t.getReservation() == null ? null : t.getReservation().getReservationNumber(),
                t.getTaskDate(), t.getTaskType(), t.getAssignedTo(), t.getTaskStatus(), t.getRemarks(), overdue);
    }
}
