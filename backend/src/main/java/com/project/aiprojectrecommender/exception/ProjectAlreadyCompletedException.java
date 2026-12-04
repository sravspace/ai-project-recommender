package com.project.aiprojectrecommender.exception;

public class ProjectAlreadyCompletedException extends RuntimeException {

    public ProjectAlreadyCompletedException(String message) {
        super(message);
    }
}