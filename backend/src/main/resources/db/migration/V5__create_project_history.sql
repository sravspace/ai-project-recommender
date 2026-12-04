CREATE TABLE project_history (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL,

    source_project_id BIGINT NOT NULL,

    title VARCHAR(255) NOT NULL,

    description TEXT,

    difficulty VARCHAR(50),

    started_at TIMESTAMP,

    completed_at TIMESTAMP NOT NULL,

    skills_gained TEXT,

    CONSTRAINT fk_project_history_user
        FOREIGN KEY (user_id)
        REFERENCES users(id),

    CONSTRAINT uk_project_history_user_project
        UNIQUE (user_id, source_project_id)
);