import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
    getProjectHistory,
    getProjectHistoryStats,
} from "../services/roadmapService";

import type {
    ProjectHistoryResponse,
    ProjectHistoryStatsResponse,
} from "../services/roadmapService";

import "./HistoryPage.css";

export default function HistoryPage() {
    const [history, setHistory] = useState<ProjectHistoryResponse[]>([]);
    const [stats, setStats] =
        useState<ProjectHistoryStatsResponse | null>(null);

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadHistory() {
            try {
                const [
                    historyResponse,
                    statsResponse,
                ] = await Promise.all([
                    getProjectHistory(),
                    getProjectHistoryStats(),
                ]);

                setHistory(historyResponse);
                setStats(statsResponse);
            } catch (error) {
                console.error(
                    "Failed to load project history:",
                    error
                );
            } finally {
                setLoading(false);
            }
        }

        loadHistory();
    }, []);

    function formatCompletedDate(date: string) {
        return new Date(date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    if (loading) {
        return (
            <main className="history-state">
                Loading your history...
            </main>
        );
    }

    return (
        <main className="history-page">
            <header className="history-header">
                <Link
                    className="history-brand"
                    to="/dashboard"
                >
                    <span>✦</span>
                    ProjectPath AI
                </Link>

                <nav className="history-nav">
                    <Link to="/dashboard">
                        Dashboard
                    </Link>

                    <Link
                        className="active"
                        to="/history"
                    >
                        History
                    </Link>

                    <Link to="/roadmap">
                        Roadmap
                    </Link>

                    <Link to="/profile">
                        Profile
                    </Link>
                </nav>

                <div className="history-header-spacer" />
            </header>

            <div className="history-shell">
                <section className="history-intro">
                    <p className="history-eyebrow">
                        YOUR JOURNEY
                    </p>

                    <h1>
                        Everything you've built.
                    </h1>

                    <p className="history-subtitle">
                        Your completed projects and the skills
                        you've gained along the way.
                    </p>
                </section>

                <section className="history-stats">
                    <article className="history-stat">
                        <div className="history-stat-icon">
                            ✓
                        </div>

                        <p>Projects completed</p>

                        <strong>
                            {stats?.completedProjects ?? 0}
                        </strong>
                    </article>

                    <article className="history-stat">
                        <div className="history-stat-icon">
                            ↗
                        </div>

                        <p>Skills gained</p>

                        <strong>
                            {stats?.totalSkillGains ?? 0}
                        </strong>
                    </article>
                </section>

                <section
                    className="history-project-section"
                    aria-label="Project history"
                >
                    <div className="history-section-heading">
                        <div>
                            <p className="history-eyebrow">
                                PROJECT HISTORY
                            </p>

                            <h2>
                                Completed projects
                            </h2>
                        </div>

                        <span>
                            {history.length}{" "}
                            {history.length === 1
                                ? "project"
                                : "projects"}
                        </span>
                    </div>

                    {history.length === 0 ? (
                        <div className="history-empty">
                            <div className="history-empty-icon">
                                ✦
                            </div>

                            <h3>
                                Nothing here yet.
                            </h3>

                            <p>
                                Complete your first project and
                                your progress will appear here.
                            </p>

                            <Link
                                className="history-action-button"
                                to="/dashboard"
                            >
                                Explore projects
                                <span>→</span>
                            </Link>
                        </div>
                    ) : (
                        <div className="history-list">
                            {history.map((project) => (
                                <article
                                    className="history-project-card"
                                    key={project.id}
                                >
                                    <div className="history-project-top">
                                        <div>
                                            <p className="history-completed-label">
                                                COMPLETED{" "}
                                                {formatCompletedDate(
                                                    project.completedAt
                                                )}
                                            </p>

                                            <h3>
                                                {project.title}
                                            </h3>
                                        </div>

                                        {project.difficulty && (
                                            <span className="history-difficulty">
                                                {project.difficulty}
                                            </span>
                                        )}
                                    </div>

                                    {project.description && (
                                        <p className="history-description">
                                            {project.description}
                                        </p>
                                    )}

                                    <div className="history-project-footer">
                                        <div>
                                            <span className="history-footer-label">
                                                SKILLS GAINED
                                            </span>

                                            <div className="history-skill-list">
                                                {project.skillsGained.length >
                                                0 ? (
                                                    project.skillsGained.map(
                                                        (skill) => (
                                                            <span
                                                                className="history-skill"
                                                                key={skill}
                                                            >
                                                                {skill}
                                                            </span>
                                                        )
                                                    )
                                                ) : (
                                                    <span className="history-no-skills">
                                                        No new skills recorded
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}