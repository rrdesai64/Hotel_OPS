package com.hotel.ops.model;

import java.util.List;

public enum BookingStatus {
    CONFIRMED, CHECKED_IN, CHECKED_OUT, CANCELLED;

    /** Statuses that hold a room for their dates (used for availability and overlap checks). */
    public static final List<BookingStatus> ACTIVE = List.of(CONFIRMED, CHECKED_IN);
}
