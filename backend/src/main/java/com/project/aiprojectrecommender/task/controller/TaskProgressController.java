package com.project.aiprojectrecommender.task.controller;

import com.project.aiprojectrecommender.task.service.TaskProgressService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskProgressController {

    private final TaskProgressService taskProgressService;

    @GetMapping("/progress")
    public ResponseEntity<TaskProgressService.TaskProgress> getProgress(
            Authentication authentication
    ) {

        String email = authentication.getName();

        return ResponseEntity.ok(
                taskProgressService.getProgress(email)
        );
    }
}