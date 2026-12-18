package com.hotel.ops.exception;

import org.springframework.http.HttpStatus;

/** 400: a value is missing, malformed or out of range. */
public class InvalidRequestException extends ApiException {
    public InvalidRequestException(String field, String message) {
        super(HttpStatus.BAD_REQUEST, field, message);
    }
}
