package com.project.aiprojectrecommender.history.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.aiprojectrecommender.entity.Project;
import com.project.aiprojectrecommender.entity.ProjectHistory;
import com.project.aiprojectrecommender.entity.ProjectRecommendation;
import com.project.aiprojectrecommender.entity.User;
import com.project.aiprojectrecommender.recommendation.dto.RecommendationResponse;
import com.project.aiprojectrecommender.repository.ProjectHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProjectHistoryService {

    private final ProjectHistoryRepository
            projectHistoryRepository;

    private final ObjectMapper objectMapper;

    @Transactional
    public void recordCompletedProject(
            Project project) {

        if (project == null
                || project.getId() == null
                || project.getActiveProject() == null
                || project.getActiveProject().getUser() == null
                || project.getActiveProject().getRecommendation() == null) {

            return;
        }

        User user =
                project.getActiveProject().getUser();

        Long sourceProjectId =
                project.getId();

        /*
         * Prevent the same Project from being recorded
         * more than once.
         */
        if (projectHistoryRepository
                .findByUserAndSourceProjectId(
                        user,
                        sourceProjectId
                )
                .isPresent()) {

            return;
        }

        ProjectRecommendation recommendation =
                project.getActiveProject()
                        .getRecommendation();

        RecommendationResponse.ProjectRecommendation
                recommendationData =
                parseRecommendation(
                        recommendation
                                .getRecommendationData()
                );

        List<String> skillsGained =
                recommendationData != null
                        && recommendationData
                                .getResumeSkills() != null
                        ? recommendationData
                                .getResumeSkills()
                        : Collections.emptyList();

        String skillsJson =
                serializeSkills(
                        skillsGained
                );

        LocalDateTime completedAt =
                LocalDateTime.now();

        ProjectHistory history =
                ProjectHistory.builder()
                        .user(user)
                        .sourceProjectId(
                                sourceProjectId
                        )
                        .title(
                                project.getTitle()
                        )
                        .description(
                                project.getDescription()
                        )
                        .difficulty(
                                project.getDifficulty()
                        )
                        .startedAt(
                                project.getCreatedAt()
                        )
                        .completedAt(
                                completedAt
                        )
                        .skillsGained(
                                skillsJson
                        )
                        .build();

        projectHistoryRepository.save(
                history
        );
    }

    @Transactional(readOnly = true)
    public List<ProjectHistory>
    getProjectHistory(User user) {

        return projectHistoryRepository
                .findByUserOrderByCompletedAtDesc(
                        user
                );
    }

    @Transactional(readOnly = true)
    public long getCompletedProjectCount(
            User user) {

        return projectHistoryRepository
                .countByUser(user);
    }

    private RecommendationResponse.ProjectRecommendation
    parseRecommendation(
            String recommendationJson) {

        try {

            return objectMapper.readValue(
                    recommendationJson,
                    RecommendationResponse
                            .ProjectRecommendation.class
            );

        } catch (JsonProcessingException e) {

            throw new RuntimeException(
                    "Failed to parse project recommendation data.",
                    e
            );
        }
    }

    private String serializeSkills(
            List<String> skills) {

        try {

            return objectMapper.writeValueAsString(
                    skills
            );

        } catch (JsonProcessingException e) {

            throw new RuntimeException(
                    "Failed to serialize project skills.",
                    e
            );
        }
    }
}