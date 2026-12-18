package com.hotel.ops.dto;

import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.model.TaskType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** taskStatus is ignored on create (new tasks are PENDING); on update it moves the task forward. */
public record TaskRequest(
        @NotNull(message = "Room is required")
        Long roomId,

        Long reservationId,

        @NotNull(message = "Task date is required")
        LocalDate taskDate,

        @NotNull(message = "Task type is required")
        TaskType taskType,

        @Size(max = 80, message = "Assignee must be at most 80 characters")
        String assignedTo,

        TaskStatus taskStatus,

        @Size(max = 500, message = "Remarks must be at most 500 characters")
        String remarks) {
}
