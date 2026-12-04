package com.project.aiprojectrecommender.roadmap.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.aiprojectrecommender.entity.ActiveProject;
import com.project.aiprojectrecommender.entity.Board;
import com.project.aiprojectrecommender.entity.Milestone;
import com.project.aiprojectrecommender.entity.Project;
import com.project.aiprojectrecommender.entity.Task;
import com.project.aiprojectrecommender.entity.User;
import com.project.aiprojectrecommender.llm.service.GeminiService;
import com.project.aiprojectrecommender.repository.ActiveProjectRepository;
import com.project.aiprojectrecommender.repository.BoardRepository;
import com.project.aiprojectrecommender.repository.ProjectRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class RoadmapTemplateService {

    private final ActiveProjectRepository activeProjectRepository;
    private final ProjectRepository projectRepository;
    private final BoardRepository boardRepository;
    private final ObjectMapper objectMapper;
    private final GeminiService geminiService;

    @Transactional
    public Project generateRoadmap(User user) {

        ActiveProject activeProject =
                activeProjectRepository.findByUser(user)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "No active project found."
                                )
                        );

        /*
         * Roadmap generation must be idempotent.
         *
         * If a roadmap already exists for the current active project,
         * return it instead of deleting it or generating a duplicate.
         * Existing task progress must never be destroyed by a repeated
         * generation request, page refresh, or concurrent request.
         */
        Project existingProject =
                projectRepository
                        .findByActiveProject(activeProject)
                        .orElse(null);

        if (existingProject != null) {

            log.info(
                    "Roadmap already exists for active project '{}'. Returning the existing roadmap.",
                    existingProject.getTitle()
            );

            return existingProject;
        }

        String recommendationData =
                activeProject
                        .getRecommendation()
                        .getRecommendationData();

        Project project =
                Project.builder()
                        .activeProject(activeProject)
                        .title(
                                activeProject
                                        .getRecommendation()
                                        .getTitle()
                        )
                        .description(
                                extractField(
                                        recommendationData,
                                        "description"
                                )
                        )
                        .difficulty(
                                extractField(
                                        recommendationData,
                                        "difficulty"
                                )
                        )
                        .createdAt(
                                LocalDateTime.now()
                        )
                        .updatedAt(
                                LocalDateTime.now()
                        )
                        .build();

        project =
                projectRepository.save(project);

        /*
         * Try to generate a personalized roadmap
         * using Gemini.
         *
         * If anything goes wrong, fall back to
         * the deterministic template.
         */
        List<Milestone> milestones;

        try {

            milestones =
                    createLlmMilestones(
                            project,
                            recommendationData
                    );

            log.info(
                    "LLM-generated roadmap created for project '{}'.",
                    project.getTitle()
            );

        } catch (Exception e) {

            log.warn(
                    "LLM roadmap generation failed. Falling back to template.",
                    e
            );

            milestones =
                    createMilestones(project);
        }

        project.setMilestones(milestones);

        Board board =
                Board.builder()
                        .project(project)
                        .createdAt(
                                LocalDateTime.now()
                        )
                        .updatedAt(
                                LocalDateTime.now()
                        )
                        .build();

        board =
                boardRepository.save(board);

        project.setBoard(board);

        return project;
    }

    /*
     * =========================================================
     * LLM ROADMAP GENERATION
     * =========================================================
     */

    private List<Milestone> createLlmMilestones(
            Project project,
            String recommendationData) throws Exception {

        String projectDescription =
                extractField(
                        recommendationData,
                        "description"
                );

        String difficulty =
                extractField(
                        recommendationData,
                        "difficulty"
                );

        String prompt =
                buildRoadmapPrompt(
                        project.getTitle(),
                        projectDescription,
                        difficulty
                );

        String rawResponse =
                geminiService.generateRaw(
                        prompt
                );

        JsonNode root =
                objectMapper.readTree(
                        rawResponse
                );

        JsonNode milestonesNode =
                root.get("milestones");

        validateMilestones(
                milestonesNode
        );

        List<Milestone> milestones =
                new ArrayList<>();

        int milestoneOrder = 1;

        for (
                JsonNode milestoneNode
                : milestonesNode
        ) {

            String title =
                    milestoneNode
                            .get("title")
                            .asText()
                            .trim();

            String description =
                    milestoneNode.hasNonNull(
                            "description"
                    )
                            ? milestoneNode
                            .get("description")
                            .asText()
                            .trim()
                            : null;

            Milestone milestone =
                    createMilestone(
                            project,
                            title,
                            description,
                            milestoneOrder
                    );

            List<String> taskTitles =
                    new ArrayList<>();

            List<String> taskDescriptions =
                    new ArrayList<>();

            JsonNode tasksNode =
                    milestoneNode.get(
                            "tasks"
                    );

            for (
                    JsonNode taskNode
                    : tasksNode
            ) {

                String taskTitle =
                        taskNode
                                .get("title")
                                .asText()
                                .trim();

                String taskDescription =
                        taskNode.hasNonNull(
                                "description"
                        )
                                ? taskNode
                                .get("description")
                                .asText()
                                .trim()
                                : null;

                taskTitles.add(
                        taskTitle
                );

                taskDescriptions.add(
                        taskDescription
                );
            }

            milestone.setTasks(
                    createTasks(
                            milestone,
                            taskTitles,
                            taskDescriptions
                    )
            );

            milestones.add(
                    milestone
            );

            milestoneOrder++;
        }

        return milestones;
    }

    private String buildRoadmapPrompt(
            String title,
            String description,
            String difficulty) {

        return """
                Create a practical implementation roadmap for this software project.

                Project title:
                %s

                Project description:
                %s

                Difficulty:
                %s

                Requirements:

                1. Generate exactly 4 milestones.
                2. Each milestone must contain exactly 4 tasks.
                3. Milestones must progress logically from setup to implementation,
                   testing, and final polish/deployment.
                4. Tasks must be concrete implementation tasks, not vague goals.
                5. Keep the roadmap achievable for the stated difficulty.
                6. Do not introduce technologies unrelated to the project.
                7. Return ONLY valid JSON.
                8. Do not wrap the JSON in markdown code fences.

                Return exactly this structure:

                {
                  "milestones": [
                    {
                      "title": "Milestone title",
                      "description": "Short milestone description",
                      "milestoneOrder": 1,
                      "tasks": [
                        {
                          "title": "Task title",
                          "description": "Short task description",
                          "taskOrder": 1
                        }
                      ]
                    }
                  ]
                }
                """.formatted(
                title,
                description,
                difficulty
        );
    }

    private void validateMilestones(
            JsonNode milestonesNode) {

        if (
                milestonesNode == null
                || !milestonesNode.isArray()
                || milestonesNode.size() != 4
        ) {

            throw new IllegalArgumentException(
                    "LLM roadmap must contain exactly 4 milestones."
            );
        }

        for (
                JsonNode milestone
                : milestonesNode
        ) {

            if (
                    !milestone.hasNonNull("title")
                    || milestone
                    .get("title")
                    .asText()
                    .trim()
                    .isEmpty()
            ) {

                throw new IllegalArgumentException(
                        "LLM milestone title is missing."
                );
            }

            JsonNode tasks =
                    milestone.get("tasks");

            if (
                    tasks == null
                    || !tasks.isArray()
                    || tasks.size() != 4
            ) {

                throw new IllegalArgumentException(
                        "Each LLM milestone must contain exactly 4 tasks."
                );
            }

            for (
                    JsonNode task
                    : tasks
            ) {

                if (
                        !task.hasNonNull("title")
                        || task
                        .get("title")
                        .asText()
                        .trim()
                        .isEmpty()
                ) {

                    throw new IllegalArgumentException(
                            "LLM task title is missing."
                    );
                }
            }
        }
    }

    /*
     * =========================================================
     * EXISTING TEMPLATE FALLBACK
     * =========================================================
     */

    private List<Milestone> createMilestones(
            Project project) {

        List<Milestone> milestones =
                new ArrayList<>();

        Milestone setup =
                createMilestone(
                        project,
                        "Setup & Planning",
                        "Set up the project foundation and define the implementation plan.",
                        1
                );

        setup.setTasks(
                createTasks(
                        setup,
                        List.of(
                                "Define project scope",
                                "Set up the development environment",
                                "Create the initial project structure",
                                "Configure required dependencies"
                        )
                )
        );

        milestones.add(
                setup
        );

        Milestone core =
                createMilestone(
                        project,
                        "Core Development",
                        "Build the main functionality of the selected project.",
                        2
                );

        core.setTasks(
                createTasks(
                        core,
                        List.of(
                                "Design the core data model",
                                "Implement the main application logic",
                                "Build the required API or application features",
                                "Connect the main components"
                        )
                )
        );

        milestones.add(
                core
        );

        Milestone testing =
                createMilestone(
                        project,
                        "Testing & Refinement",
                        "Test the project and improve reliability and usability.",
                        3
                );

        testing.setTasks(
                createTasks(
                        testing,
                        List.of(
                                "Write tests for core functionality",
                                "Test edge cases and error handling",
                                "Fix discovered issues",
                                "Refine the user experience"
                        )
                )
        );

        milestones.add(
                testing
        );

        Milestone deployment =
                createMilestone(
                        project,
                        "Polish & Deployment",
                        "Prepare the completed project for demonstration and deployment.",
                        4
                );

        deployment.setTasks(
                createTasks(
                        deployment,
                        List.of(
                                "Add final documentation",
                                "Clean up the codebase",
                                "Prepare deployment configuration",
                                "Deploy the project"
                        )
                )
        );

        milestones.add(
                deployment
        );

        return milestones;
    }

    private Milestone createMilestone(
            Project project,
            String title,
            String description,
            int order) {

        return Milestone.builder()
                .project(project)
                .title(title)
                .description(description)
                .milestoneOrder(order)
                .status("TODO")
                .createdAt(
                        LocalDateTime.now()
                )
                .updatedAt(
                        LocalDateTime.now()
                )
                .build();
    }

    private List<Task> createTasks(
            Milestone milestone,
            List<String> taskTitles) {

        List<String> descriptions =
                new ArrayList<>();

        for (
                int i = 0;
                i < taskTitles.size();
                i++
        ) {

            descriptions.add(null);
        }

        return createTasks(
                milestone,
                taskTitles,
                descriptions
        );
    }

    private List<Task> createTasks(
            Milestone milestone,
            List<String> taskTitles,
            List<String> taskDescriptions) {

        List<Task> tasks =
                new ArrayList<>();

        int order = 1;

        for (
                int i = 0;
                i < taskTitles.size();
                i++
        ) {

            String title =
                    taskTitles.get(i);

            String description =
                    taskDescriptions.get(i);

            Task task =
                    Task.builder()
                            .milestone(
                                    milestone
                            )
                            .title(
                                    title
                            )
                            .description(
                                    description
                            )
                            .taskOrder(
                                    order
                            )
                            .status(
                                    "TODO"
                            )
                            .createdAt(
                                    LocalDateTime.now()
                            )
                            .updatedAt(
                                    LocalDateTime.now()
                            )
                            .build();

            tasks.add(
                    task
            );

            order++;
        }

        return tasks;
    }

    /*
     * =========================================================
     * ROADMAP RETRIEVAL
     * =========================================================
     */

    @Transactional(readOnly = true)
    public Project getActiveRoadmap(
            User user) {

        ActiveProject activeProject =
                activeProjectRepository
                        .findByUser(user)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "No active project found."
                                )
                        );

        return projectRepository
                .findByActiveProject(
                        activeProject
                )
                .orElseThrow(() ->
                        new RuntimeException(
                                "No roadmap has been generated for the active project."
                        )
                );
    }

    /*
     * =========================================================
     * RECOMMENDATION DATA HELPERS
     * =========================================================
     */

    private String extractField(
            String recommendationData,
            String fieldName) {

        try {

            JsonNode json =
                    objectMapper.readTree(
                            recommendationData
                    );

            JsonNode field =
                    json.get(fieldName);

            if (
                    field == null
                    || field.isNull()
            ) {

                return null;
            }

            return field.asText();

        } catch (Exception e) {

            return null;
        }
    }
} 
