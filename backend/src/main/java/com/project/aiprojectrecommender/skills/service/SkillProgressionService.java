package com.project.aiprojectrecommender.skills.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.aiprojectrecommender.entity.Project;
import com.project.aiprojectrecommender.entity.ProjectRecommendation;
import com.project.aiprojectrecommender.entity.Skill;
import com.project.aiprojectrecommender.entity.User;
import com.project.aiprojectrecommender.entity.UserSkill;
import com.project.aiprojectrecommender.enums.Proficiency;
import com.project.aiprojectrecommender.recommendation.dto.RecommendationResponse;
import com.project.aiprojectrecommender.repository.SkillRepository;
import com.project.aiprojectrecommender.repository.UserSkillRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SkillProgressionService {

    private final SkillRepository skillRepository;

    private final UserSkillRepository userSkillRepository;

    private final ObjectMapper objectMapper;

    @Transactional
    public void processProjectCompletion(Project project) {

        if (project == null
                || project.getActiveProject() == null
                || project.getActiveProject().getUser() == null
                || project.getActiveProject().getRecommendation() == null) {
            return;
        }

        User user = project.getActiveProject().getUser();

        ProjectRecommendation recommendation =
                project.getActiveProject().getRecommendation();

        RecommendationResponse.ProjectRecommendation data =
                parseRecommendation(
                        recommendation.getRecommendationData()
                );

        if (data == null) {
            return;
        }

        Map<String, String> existingSkills =
                normalizeSkills(data.getExistingSkills());

        Map<String, String> resumeSkills =
                normalizeSkills(data.getResumeSkills());

        /*
         * Combine both collections without duplicates.
         */
        Set<String> allSkillKeys = new LinkedHashSet<>();

        allSkillKeys.addAll(existingSkills.keySet());
        allSkillKeys.addAll(resumeSkills.keySet());

        for (String key : allSkillKeys) {

            /*
             * Resume skills take priority when a skill appears
             * in both collections.
             */
            if (resumeSkills.containsKey(key)) {

                processResumeSkill(
                        user,
                        resumeSkills.get(key)
                );

            } else {

                processExistingSkill(
                        user,
                        existingSkills.get(key)
                );
            }
        }
    }

    private void processExistingSkill(
            User user,
            String skillName) {

        Skill skill = findExistingSkill(skillName);

        if (skill == null) {
            return;
        }

        UserSkill userSkill = userSkillRepository
                .findByUserAndSkill(user, skill)
                .orElse(null);

        if (userSkill == null) {
            return;
        }

        upgradeUserSkill(userSkill);
    }

    private void processResumeSkill(
            User user,
            String skillName) {

        Skill skill = findOrCreateSkill(skillName);

        UserSkill userSkill = userSkillRepository
                .findByUserAndSkill(user, skill)
                .orElse(null);

        LocalDateTime now = LocalDateTime.now();

        if (userSkill == null) {

            userSkill = UserSkill.builder()
                    .user(user)
                    .skill(skill)
                    .proficiency(Proficiency.BEGINNER)
                    .verified(false)
                    .createdAt(now)
                    .updatedAt(now)
                    .build();

        } else {

            upgradeUserSkill(userSkill);
            return;
        }

        userSkillRepository.save(userSkill);
    }

    private void upgradeUserSkill(UserSkill userSkill) {

        userSkill.setProficiency(
                upgradeProficiency(
                        userSkill.getProficiency()
                )
        );

        userSkill.setUpdatedAt(LocalDateTime.now());

        userSkillRepository.save(userSkill);
    }

    private Map<String, String> normalizeSkills(
            List<String> skills) {

        Map<String, String> normalized =
                new LinkedHashMap<>();

        if (skills == null) {
            return normalized;
        }

        for (String skillName : skills) {

            if (isBlank(skillName)) {
                continue;
            }

            String cleaned = skillName
                    .trim()
                    .replaceAll("\\s+", " ");

            String key = cleaned.toLowerCase(Locale.ROOT);

            normalized.putIfAbsent(key, cleaned);
        }

        return normalized;
    }

    private Skill findExistingSkill(String skillName) {

        return skillRepository.findAll()
                .stream()
                .filter(skill ->
                        skill.getName() != null
                                && skill.getName()
                                .trim()
                                .equalsIgnoreCase(skillName)
                )
                .findFirst()
                .orElse(null);
    }

    private Skill findOrCreateSkill(String skillName) {

        Skill existingSkill = findExistingSkill(skillName);

        if (existingSkill != null) {
            return existingSkill;
        }

        return skillRepository.save(
                Skill.builder()
                        .name(skillName.trim())
                        .build()
        );
    }

    private Proficiency upgradeProficiency(
            Proficiency current) {

        if (current == null) {
            return Proficiency.BEGINNER;
        }

        return switch (current) {

            case BEGINNER -> Proficiency.INTERMEDIATE;

            case INTERMEDIATE -> Proficiency.ADVANCED;

            case ADVANCED -> Proficiency.EXPERT;

            case EXPERT -> Proficiency.EXPERT;
        };
    }

    private boolean isBlank(String value) {

        return value == null || value.trim().isEmpty();
    }

    private RecommendationResponse.ProjectRecommendation
    parseRecommendation(String recommendationJson) {

        try {

            return objectMapper.readValue(
                    recommendationJson,
                    RecommendationResponse.ProjectRecommendation.class
            );

        } catch (JsonProcessingException e) {

            throw new RuntimeException(
                    "Failed to parse project recommendation data.",
                    e
            );
        }
    }
}