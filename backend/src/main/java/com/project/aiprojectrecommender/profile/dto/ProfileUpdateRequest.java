package com.project.aiprojectrecommender.profile.dto;

import com.project.aiprojectrecommender.enums.ExperienceLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProfileUpdateRequest {

    @NotBlank(message = "Full name cannot be blank.")
    @Size(max = 100, message = "Full name cannot exceed 100 characters.")
    private String fullName;

    @Size(max = 500, message = "Bio cannot exceed 500 characters.")
    private String bio;

    private ExperienceLevel experienceLevel;

    @Size(max = 2000, message = "Goals cannot exceed 2000 characters.")
    private String goals;

    @Size(max = 2000, message = "Interests cannot exceed 2000 characters.")
    private String interests;

    @Size(max = 100, message = "Time availability cannot exceed 100 characters.")
    private String timeAvailability;

    @Size(max = 2048, message = "GitHub URL cannot exceed 2048 characters.")
    @Pattern(
            regexp = "^(https?://)?(www\\.)?github\\.com/[^\\s]+$|^$",
            message = "Enter a valid GitHub URL."
    )
    private String githubUrl;

    @Size(max = 2048, message = "LinkedIn URL cannot exceed 2048 characters.")
    @Pattern(
            regexp = "^(https?://)?(www\\.)?linkedin\\.com/[^\\s]+$|^$",
            message = "Enter a valid LinkedIn URL."
    )
    private String linkedinUrl;
}