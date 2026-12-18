package com.hotel.ops.exception;

import org.springframework.http.HttpStatus;

/** Base type for errors that map to a specific HTTP status and, optionally, one form field. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String field;

    public ApiException(HttpStatus status, String field, String message) {
        super(message);
        this.status = status;
        this.field = field;
    }

    public HttpStatus getStatus() { return status; }

    public String getField() { return field; }
}
