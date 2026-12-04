package com.project.aiprojectrecommender.repository;

import com.project.aiprojectrecommender.entity.Milestone;
import com.project.aiprojectrecommender.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TaskRepository
        extends JpaRepository<Task, Long> {

    List<Task> findByMilestoneOrderByTaskOrder(
            Milestone milestone
    );

    Optional<Task>
    findByIdAndMilestone_Project_ActiveProject_User_Email(
            Long taskId,
            String email
    );

    long countByMilestone_Project_ActiveProject_User_Email(
            String email
    );

    long countByMilestone_Project_ActiveProject_User_EmailAndStatus(
            String email,
            String status
    );

    long countByMilestone_Project_Id(
            Long projectId
    );

    long countByMilestone_Project_IdAndStatus(
            Long projectId,
            String status
    );
}