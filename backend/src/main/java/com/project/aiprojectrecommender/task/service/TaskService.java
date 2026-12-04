package com.project.aiprojectrecommender.task.service;

import com.project.aiprojectrecommender.entity.Project;
import com.project.aiprojectrecommender.entity.Task;
import com.project.aiprojectrecommender.exception.ProjectAlreadyCompletedException;
import com.project.aiprojectrecommender.history.service.ProjectHistoryService;
import com.project.aiprojectrecommender.repository.ProjectRepository;
import com.project.aiprojectrecommender.repository.TaskRepository;
import com.project.aiprojectrecommender.skills.service.SkillProgressionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final SkillProgressionService skillProgressionService;
    private final ProjectHistoryService projectHistoryService;

    @Transactional
    public Task updateStatus(Long taskId, String email, String status) {

        validateStatus(status);

        // Initial lookup is used only to identify the project to lock.
        Task initialTask = taskRepository
                .findByIdAndMilestone_Project_ActiveProject_User_Email(
                        taskId,
                        email
                )
                .orElseThrow(() -> new RuntimeException("Task not found."));

        Long projectId = initialTask.getMilestone()
                .getProject()
                .getId();

        // Serialize task updates and completion processing for this project.
        Project project = projectRepository
                .findByIdForUpdate(projectId)
                .orElseThrow(() -> new RuntimeException("Project not found."));

        // A completed project cannot be reopened or modified.
        if (project.getCompletedAt() != null) {
            throw new ProjectAlreadyCompletedException(
                    "This project has already been completed."
            );
        }

        // Re-fetch after acquiring the project lock to avoid using stale task state.
        Task task = taskRepository
                .findByIdAndMilestone_Project_ActiveProject_User_Email(
                        taskId,
                        email
                )
                .orElseThrow(() -> new RuntimeException("Task not found."));

        // Ensure the task still belongs to the project we locked.
        Long currentProjectId = task.getMilestone()
                .getProject()
                .getId();

        if (!projectId.equals(currentProjectId)) {
            throw new IllegalStateException(
                    "Task no longer belongs to the project being updated."
            );
        }

        String previousStatus = task.getStatus();

        if (previousStatus.equals(status)) {
            return task;
        }

        LocalDateTime now = LocalDateTime.now();
        task.setStatus(status);
        task.setUpdatedAt(now);

        Task savedTask = taskRepository.save(task);

        // Only a transition into DONE can trigger completion processing.
        if (!"DONE".equals(previousStatus) && "DONE".equals(status)) {
            checkProjectCompletion(project, now);
        }

        return savedTask;
    }

    private void checkProjectCompletion(Project project, LocalDateTime completedAt) {

        long totalTasks = taskRepository
                .countByMilestone_Project_Id(project.getId());

        long completedTasks = taskRepository
                .countByMilestone_Project_IdAndStatus(
                        project.getId(),
                        "DONE"
                );

        if (totalTasks == 0 || completedTasks != totalTasks) {
            return;
        }

        // Mark completion before history/skill processing. All are in this transaction.
        project.setCompletedAt(completedAt);
        project.setUpdatedAt(completedAt);
        projectRepository.save(project);

        projectHistoryService.recordCompletedProject(project);
        skillProgressionService.processProjectCompletion(project);
    }

    private void validateStatus(String status) {

        if (status == null) {
            throw new IllegalArgumentException("Status is required.");
        }

        if (!status.equals("TODO")
                && !status.equals("IN_PROGRESS")
                && !status.equals("DONE")) {

            throw new IllegalArgumentException(
                    "Invalid task status. Allowed values: TODO, IN_PROGRESS, DONE."
            );
        }
    }
}
