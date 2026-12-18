package com.hotel.ops.exception;

import org.springframework.http.HttpStatus;

/** 409: the request is well-formed but breaks a business rule or the current state of the data. */
public class ConflictException extends ApiException {
    public ConflictException(String message) {
        super(HttpStatus.CONFLICT, null, message);
    }

    public ConflictException(String field, String message) {
        super(HttpStatus.CONFLICT, field, message);
    }
}
