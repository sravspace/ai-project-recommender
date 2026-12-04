package com.project.aiprojectrecommender.repository;

import com.project.aiprojectrecommender.entity.ProjectHistory;
import com.project.aiprojectrecommender.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProjectHistoryRepository
        extends JpaRepository<ProjectHistory, Long> {

    List<ProjectHistory>
    findByUserOrderByCompletedAtDesc(
            User user
    );

    Optional<ProjectHistory>
    findByUserAndSourceProjectId(
            User user,
            Long sourceProjectId
    );

    long countByUser(
            User user
    );
}