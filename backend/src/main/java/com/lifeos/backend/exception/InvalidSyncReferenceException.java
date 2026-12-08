package com.lifeos.backend.exception;

public class InvalidSyncReferenceException extends RuntimeException {
    public InvalidSyncReferenceException(String message) {
        super(message);
    }
}
