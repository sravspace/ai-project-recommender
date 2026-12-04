package com.project.aiprojectrecommender.task.service;

import com.project.aiprojectrecommender.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class TaskProgressService {

    private final TaskRepository taskRepository;

    @Transactional(readOnly = true)
    public TaskProgress getProgress(String email) {

        long totalTasks =
                taskRepository
                        .countByMilestone_Project_ActiveProject_User_Email(
                                email
                        );

        long completedTasks =
                taskRepository
                        .countByMilestone_Project_ActiveProject_User_EmailAndStatus(
                                email,
                                "DONE"
                        );

        long inProgressTasks =
                taskRepository
                        .countByMilestone_Project_ActiveProject_User_EmailAndStatus(
                                email,
                                "IN_PROGRESS"
                        );

        long todoTasks =
                taskRepository
                        .countByMilestone_Project_ActiveProject_User_EmailAndStatus(
                                email,
                                "TODO"
                        );

        int progressPercentage = 0;

        if (totalTasks > 0) {
            progressPercentage =
                    (int) Math.round(
                            (completedTasks * 100.0) / totalTasks
                    );
        }

        return new TaskProgress(
                totalTasks,
                completedTasks,
                inProgressTasks,
                todoTasks,
                progressPercentage
        );
    }

    public record TaskProgress(
            long totalTasks,
            long completedTasks,
            long inProgressTasks,
            long todoTasks,
            int progressPercentage
    ) {
    }
}