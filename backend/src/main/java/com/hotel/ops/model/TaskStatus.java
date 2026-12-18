package com.hotel.ops.model;

import java.util.List;

public enum TaskStatus {
    PENDING, IN_PROGRESS, COMPLETED;

    public static final List<TaskStatus> OPEN = List.of(PENDING, IN_PROGRESS);
}
