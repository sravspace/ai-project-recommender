package com.project.aiprojectrecommender.recommendation.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.aiprojectrecommender.entity.ActiveProject;
import com.project.aiprojectrecommender.entity.Project;
import com.project.aiprojectrecommender.entity.ProjectHistory;
import com.project.aiprojectrecommender.entity.ProjectRecommendation;
import com.project.aiprojectrecommender.entity.User;
import com.project.aiprojectrecommender.entity.UserProfile;
import com.project.aiprojectrecommender.entity.UserSkill;
import com.project.aiprojectrecommender.llm.service.GeminiService;
import com.project.aiprojectrecommender.llm.util.PromptBuilder;
import com.project.aiprojectrecommender.recommendation.dto.RecommendationResponse;
import com.project.aiprojectrecommender.repository.ActiveProjectRepository;
import com.project.aiprojectrecommender.repository.ProjectHistoryRepository;
import com.project.aiprojectrecommender.repository.ProjectRecommendationRepository;
import com.project.aiprojectrecommender.repository.ProjectRepository;
import com.project.aiprojectrecommender.repository.UserProfileRepository;
import com.project.aiprojectrecommender.repository.UserRepository;
import com.project.aiprojectrecommender.repository.UserSkillRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RecommendationService {

    private static final int TARGET_RECOMMENDATION_COUNT = 5;

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final UserSkillRepository userSkillRepository;

    private final ProjectRecommendationRepository
            projectRecommendationRepository;

    private final ProjectHistoryRepository
            projectHistoryRepository;

    private final ActiveProjectRepository activeProjectRepository;
    private final ProjectRepository projectRepository;

    private final PromptBuilder promptBuilder;
    private final GeminiService geminiService;
    private final ObjectMapper objectMapper;


    @Transactional
    public RecommendationResponse recommendProjects(String email) {

        User user =
                userRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "User not found."
                                )
                        );


        /*
         * Load everything that has already been generated
         * for this user.
         */
        List<ProjectRecommendation> savedRecommendations =
                projectRecommendationRepository
                        .findByUserOrderByIdAsc(user);


        /*
         * Load completed projects from history.
         *
         * Their titles are used to ensure completed projects
         * never return to the recommendation pool.
         */
        Set<String> completedProjectTitles =
                projectHistoryRepository
                        .findByUserOrderByCompletedAtDesc(user)
                        .stream()
                        .map(ProjectHistory::getTitle)
                        .filter(title -> title != null)
                        .map(this::normalizeTitle)
                        .collect(Collectors.toCollection(HashSet::new));


        /*
         * Keep only recommendations that have not already
         * been completed.
         */
        List<ProjectRecommendation> eligibleRecommendations =
                savedRecommendations.stream()
                        .filter(recommendation ->
                                !completedProjectTitles.contains(
                                        normalizeTitle(
                                                recommendation.getTitle()
                                        )
                                )
                        )
                        .toList();


        /*
         * If we already have enough usable recommendations,
         * simply return the first five.
         */
        if (eligibleRecommendations.size()
                >= TARGET_RECOMMENDATION_COUNT) {

            return buildResponseFromDatabase(
                    eligibleRecommendations
                            .subList(
                                    0,
                                    TARGET_RECOMMENDATION_COUNT
                            )
            );
        }


        /*
         * We need more recommendations.
         *
         * Exclude:
         * - completed projects
         * - recommendations already stored for the user
         *
         * This prevents Gemini from repeatedly generating
         * the same projects.
         */
        Set<String> excludedTitles =
                new HashSet<>(
                        completedProjectTitles
                );

        savedRecommendations.stream()
                .map(ProjectRecommendation::getTitle)
                .filter(title -> title != null)
                .map(this::normalizeTitle)
                .forEach(excludedTitles::add);


        UserProfile profile =
                userProfileRepository.findByUser(user)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Profile not found."
                                )
                        );


        List<UserSkill> userSkills =
                userSkillRepository.findByUser(user);


        String prompt =
                promptBuilder.buildPrompt(
                        profile,
                        userSkills
                );


        prompt =
                appendExclusionInstructions(
                        prompt,
                        excludedTitles
                );


        String geminiOutput =
                geminiService.generate(prompt);


        try {

            RecommendationResponse response =
                    objectMapper.readValue(
                            geminiOutput,
                            RecommendationResponse.class
                    );


            List<ProjectRecommendation>
                    newlySavedRecommendations =
                    saveNewRecommendations(
                            user,
                            response,
                            excludedTitles
                    );


            /*
             * Combine the still-valid old recommendations
             * with the newly generated recommendations.
             */
            List<ProjectRecommendation> combined =
                    new ArrayList<>();


            combined.addAll(
                    eligibleRecommendations
            );

            combined.addAll(
                    newlySavedRecommendations
            );


            /*
             * Return up to five recommendations.
             */
            List<ProjectRecommendation> finalRecommendations =
                    combined.stream()
                            .limit(
                                    TARGET_RECOMMENDATION_COUNT
                            )
                            .toList();


            return buildResponseFromDatabase(
                    finalRecommendations
            );

        } catch (JsonProcessingException e) {

            throw new RuntimeException(
                    "Failed to parse Gemini recommendation response.",
                    e
            );
        }
    }


    private List<ProjectRecommendation>
    saveNewRecommendations(
            User user,
            RecommendationResponse response,
            Set<String> excludedTitles) {

        List<ProjectRecommendation> saved =
                new ArrayList<>();


        if (response.getProjects() == null) {
            return saved;
        }


        Set<String> titlesAlreadyUsed =
                new HashSet<>(
                        excludedTitles
                );


        for (
                RecommendationResponse.ProjectRecommendation recommendation
                : response.getProjects()
        ) {

            if (recommendation == null
                    || recommendation.getTitle() == null
                    || recommendation.getTitle().trim().isEmpty()) {

                continue;
            }


            String normalizedTitle =
                    normalizeTitle(
                            recommendation.getTitle()
                    );


            /*
             * Prevent Gemini from returning duplicates within
             * the newly generated batch.
             */
            if (titlesAlreadyUsed.contains(
                    normalizedTitle
            )) {

                continue;
            }


            try {

                String recommendationJson =
                        objectMapper.writeValueAsString(
                                recommendation
                        );


                ProjectRecommendation entity =
                        ProjectRecommendation.builder()
                                .user(user)
                                .title(
                                        recommendation.getTitle()
                                )
                                .recommendationData(
                                        recommendationJson
                                )
                                .createdAt(
                                        LocalDateTime.now()
                                )
                                .build();


                entity =
                        projectRecommendationRepository
                                .save(entity);


                recommendation.setId(
                        entity.getId()
                );


                saved.add(entity);


                titlesAlreadyUsed.add(
                        normalizedTitle
                );

            } catch (JsonProcessingException e) {

                throw new RuntimeException(
                        "Failed to save project recommendation.",
                        e
                );
            }
        }


        return saved;
    }


    private String appendExclusionInstructions(
            String basePrompt,
            Set<String> excludedTitles) {

        if (excludedTitles.isEmpty()) {
            return basePrompt;
        }


        String excludedProjects =
                excludedTitles.stream()
                        .sorted()
                        .map(title ->
                                "- " + title
                        )
                        .collect(
                                Collectors.joining("\n")
                        );


        return basePrompt + """     
                ADDITIONAL RECOMMENDATION CONSTRAINTS

                The following projects have already been recommended
                to this user or have already been completed.

                Do NOT recommend any of them again.
                Projects to exclude:
                %s

                Generate projects that are materially different from
                the excluded projects.

                Do not simply rename, slightly modify, or rebrand an
                excluded project.

                Continue to follow all personalization, feasibility,
                difficulty, learning-path, and portfolio-quality
                requirements from the main prompt.
                """.formatted(
                excludedProjects
        );
    }


    private String normalizeTitle(
            String title) {

        if (title == null) {
            return "";
        }

        return title
                .trim()
                .replaceAll(
                        "\\s+",
                        " "
                )
                .toLowerCase();
    }


    private RecommendationResponse
    buildResponseFromDatabase(
            List<ProjectRecommendation>
                    savedRecommendations) {

        RecommendationResponse response =
                new RecommendationResponse();


        List<RecommendationResponse.ProjectRecommendation>
                projects =
                savedRecommendations.stream()
                        .map(saved -> {

                            try {

                                RecommendationResponse.ProjectRecommendation
                                        recommendation =
                                        objectMapper.readValue(
                                                saved.getRecommendationData(),
                                                RecommendationResponse
                                                        .ProjectRecommendation
                                                        .class
                                        );


                                recommendation.setId(
                                        saved.getId()
                                );


                                return recommendation;

                            } catch (JsonProcessingException e) {

                                throw new RuntimeException(
                                        "Failed to read saved project recommendation.",
                                        e
                                );
                            }
                        })
                        .toList();


        response.setProjects(
                projects
        );


        return response;
    }


    @Transactional
    public void selectProject(
            String email,
            Long recommendationId) {

        User user =
                userRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "User not found."
                                )
                        );

        ProjectRecommendation recommendation =
                projectRecommendationRepository
                        .findById(recommendationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recommendation not found."
                                )
                        );

        /*
         * Security check: users may select only their own
         * recommendations.
         */
        if (!recommendation.getUser().getId()
                .equals(user.getId())) {

            throw new RuntimeException(
                    "You cannot select another user's recommendation."
            );
        }

        ActiveProject activeProject =
                activeProjectRepository
                        .findByUser(user)
                        .orElse(null);

        /*
         * Selecting the currently active recommendation is
         * an idempotent no-op. Do not reset its roadmap.
         */
        if (activeProject != null &&
                activeProject.getRecommendation() != null &&
                activeProject.getRecommendation().getId()
                        .equals(recommendationId)) {
            return;
        }

        if (activeProject != null) {

            Project existingProject =
                    projectRepository
                            .findByActiveProject(activeProject)
                            .orElse(null);

            if (existingProject != null) {

                /*
                 * Switching projects is allowed only after the
                 * current project has a completion-history record.
                 * An unfinished roadmap must never be silently
                 * deleted just because another card was clicked.
                 */
                String currentTitle =
                        activeProject.getRecommendation() == null
                                ? null
                                : activeProject.getRecommendation().getTitle();

                boolean currentProjectCompleted =
                        currentTitle != null &&
                        projectHistoryRepository
                                .findByUserOrderByCompletedAtDesc(user)
                                .stream()
                                .anyMatch(history ->
                                        normalizeTitle(history.getTitle())
                                                .equals(normalizeTitle(currentTitle))
                                );

                if (!currentProjectCompleted) {
                    throw new IllegalStateException(
                            "Finish your current project before selecting another one."
                    );
                }

                projectRepository.delete(existingProject);
                projectRepository.flush();
            }

            activeProject.setRecommendation(recommendation);
            activeProject.setSelectedAt(LocalDateTime.now());

            activeProjectRepository.save(activeProject);

        } else {

            activeProject =
                    ActiveProject.builder()
                            .user(user)
                            .recommendation(recommendation)
                            .selectedAt(LocalDateTime.now())
                            .build();

            activeProjectRepository.save(activeProject);
        }
    }


    @Transactional(readOnly = true)
    public ActiveProject findActiveProject(
            User user) {

        return activeProjectRepository
                .findByUser(user)
                .orElse(null);
    }
}