package com.project.aiprojectrecommender.task.controller;

import com.project.aiprojectrecommender.entity.Task;
import com.project.aiprojectrecommender.task.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @PatchMapping("/{taskId}/status")
    public ResponseEntity<TaskStatusResponse> updateTaskStatus(
            @PathVariable Long taskId,
            @RequestBody UpdateTaskStatusRequest request,
            Authentication authentication) {

        String email =
                authentication.getName();

        Task task =
                taskService.updateStatus(
                        taskId,
                        email,
                        request.status()
                );

        return ResponseEntity.ok(
                new TaskStatusResponse(
                        task.getId(),
                        task.getStatus(),
                        task.getUpdatedAt()
                )
        );
    }

    public record UpdateTaskStatusRequest(
            String status
    ) {
    }

    public record TaskStatusResponse(
            Long id,
            String status,
            LocalDateTime updatedAt
    ) {
    }
}