package com.project.aiprojectrecommender.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "project_history",
        uniqueConstraints = {
                @UniqueConstraint(
                        columnNames = {
                                "user_id",
                                "source_project_id"
                        }
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProjectHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "user_id",
            nullable = false
    )
    private User user;

    /*
     * ID of the original Project entity.
     *
     * This is intentionally NOT a foreign key.
     * Project rows may be deleted when a new active project
     * is selected, while history must remain permanent.
     */
    @Column(
            name = "source_project_id",
            nullable = false
    )
    private Long sourceProjectId;

    @Column(
            nullable = false
    )
    private String title;

    @Column(
            columnDefinition = "TEXT"
    )
    private String description;

    @Column(
            length = 50
    )
    private String difficulty;

    @Column(
            name = "started_at"
    )
    private LocalDateTime startedAt;

    @Column(
            name = "completed_at",
            nullable = false
    )
    private LocalDateTime completedAt;

    /*
     * JSON array containing the skills associated with
     * the completed project.
     *
     * Example:
     * ["Log Analysis & Parsing",
     *  "REST API Development",
     *  "Security Event Monitoring"]
     */
    @Column(
            name = "skills_gained",
            columnDefinition = "TEXT"
    )
    private String skillsGained;
}