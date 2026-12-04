package com.project.aiprojectrecommender.history.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.aiprojectrecommender.entity.ProjectHistory;
import com.project.aiprojectrecommender.entity.User;
import com.project.aiprojectrecommender.history.service.ProjectHistoryService;
import com.project.aiprojectrecommender.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/project-history")
@RequiredArgsConstructor
public class ProjectHistoryController {

    private final ProjectHistoryService projectHistoryService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @GetMapping
    public ResponseEntity<List<ProjectHistoryResponse>> getHistory(
            Authentication authentication) {

        User user =
                userRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "User not found."
                                )
                        );

        List<ProjectHistoryResponse> history =
                projectHistoryService
                        .getProjectHistory(user)
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(history);
    }

    @GetMapping("/stats")
    public ResponseEntity<ProjectHistoryStatsResponse> getStats(
            Authentication authentication) {

        User user =
                userRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "User not found."
                                )
                        );

        List<ProjectHistory> history =
                projectHistoryService
                        .getProjectHistory(user);

        long completedProjects =
                history.size();

        long totalSkillGains =
                history.stream()
                        .mapToLong(historyEntry ->
                                parseSkills(
                                        historyEntry
                                                .getSkillsGained()
                                ).size()
                        )
                        .sum();

        return ResponseEntity.ok(
                new ProjectHistoryStatsResponse(
                        completedProjects,
                        totalSkillGains
                )
        );
    }

    private ProjectHistoryResponse toResponse(
            ProjectHistory history) {

        return new ProjectHistoryResponse(
                history.getId(),
                history.getTitle(),
                history.getDescription(),
                history.getDifficulty(),
                history.getStartedAt(),
                history.getCompletedAt(),
                parseSkills(
                        history.getSkillsGained()
                )
        );
    }

    private List<String> parseSkills(
            String skillsJson) {

        if (skillsJson == null
                || skillsJson.isBlank()) {

            return List.of();
        }

        try {

            return objectMapper.readValue(
                    skillsJson,
                    new TypeReference<List<String>>() {}
            );

        } catch (JsonProcessingException e) {

            throw new RuntimeException(
                    "Failed to parse project history skills.",
                    e
            );
        }
    }

    public record ProjectHistoryResponse(
            Long id,
            String title,
            String description,
            String difficulty,
            java.time.LocalDateTime startedAt,
            java.time.LocalDateTime completedAt,
            List<String> skillsGained
    ) {
    }

    public record ProjectHistoryStatsResponse(
            long completedProjects,
            long totalSkillGains
    ) {
    }
}