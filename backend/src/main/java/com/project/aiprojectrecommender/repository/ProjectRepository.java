package com.project.aiprojectrecommender.repository;

import com.project.aiprojectrecommender.entity.ActiveProject;
import com.project.aiprojectrecommender.entity.Project;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ProjectRepository
        extends JpaRepository<Project, Long> {

    Optional<Project> findByActiveProject(
            ActiveProject activeProject
    );

    boolean existsByActiveProject(
            ActiveProject activeProject
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT p
            FROM Project p
            WHERE p.id = :projectId
            """)
    Optional<Project> findByIdForUpdate(
            @Param("projectId") Long projectId
    );
}