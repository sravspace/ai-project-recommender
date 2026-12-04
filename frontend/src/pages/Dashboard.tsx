import {
    useEffect,
    useRef,
    useState,
} from "react";

import { Link } from "react-router-dom";

import api from "../api/axios";

import type {
    ProjectRecommendation,
    RecommendationResponse,
} from "../types/recommendation";

import {
    getProjectHistory,
    getProjectHistoryStats,
    getTaskProgress,
} from "../services/roadmapService";

import type {
    ProjectHistoryResponse,
    ProjectHistoryStatsResponse,
    TaskProgressResponse,
} from "../services/roadmapService";

import "./Dashboard.css";


interface Profile {
    fullName: string | null;
    bio: string | null;
    experienceLevel: string | null;
    goals: string | null;
    interests: string | null;
    timeAvailability: string | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
    profileCompleted: boolean;
}
function getSafeExternalUrl(url: string | null): string | null {
    if (!url?.trim()) {
        return null;
    }

    const trimmedUrl = url.trim();

    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
        ? trimmedUrl
        : `https://${trimmedUrl}`;

    try {
        const parsedUrl = new URL(normalizedUrl);

        if (
            parsedUrl.protocol !== "http:" &&
            parsedUrl.protocol !== "https:"
        ) {
            return null;
        }

        return parsedUrl.href;
    } catch {
        return null;
    }
}


export default function Dashboard() {

    const [profile, setProfile] =
        useState<Profile | null>(null);

    const [recommendations, setRecommendations] =
        useState<ProjectRecommendation[]>([]);

    const [activeProject, setActiveProject] =
        useState<ProjectRecommendation | null>(null);

    const [progress, setProgress] =
        useState<TaskProgressResponse | null>(null);

    const [history, setHistory] =
        useState<ProjectHistoryResponse[]>([]);

    const [historyStats, setHistoryStats] =
        useState<ProjectHistoryStatsResponse | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [recommendationLoading, setRecommendationLoading] =
        useState(true);

    const [progressLoading, setProgressLoading] =
        useState(false);

    const [historyLoading, setHistoryLoading] =
        useState(true);

    const [selectedProjectId, setSelectedProjectId] =
        useState<number | null>(null);

    const [selectingProjectId, setSelectingProjectId] =
        useState<number | null>(null);

    const hasFetched = useRef(false);


    useEffect(() => {

        async function fetchData() {

            if (hasFetched.current) {
                return;
            }

            hasFetched.current = true;

            try {

                const profileResponse =
                    await api.get("/profile/me");

                setProfile(
                    profileResponse.data
                );


                const recommendationResponse =
                    await api.get<RecommendationResponse>(
                        "/recommendations/me"
                    );

                setRecommendations(
                    recommendationResponse.data.projects
                );


                let loadedHistory: ProjectHistoryResponse[] = [];

                try {

                    const [
                        historyResponse,
                        historyStatsResponse
                    ] = await Promise.all([
                        getProjectHistory(),
                        getProjectHistoryStats()
                    ]);

                    loadedHistory = historyResponse;

                    setHistory(
                        historyResponse
                    );

                    setHistoryStats(
                        historyStatsResponse
                    );

                } catch (historyError) {

                    console.error(
                        "Failed to load project history:",
                        historyError
                    );

                } finally {

                    setHistoryLoading(false);

                }


                const activeProjectResponse =
                    await api.get<ProjectRecommendation | null>(
                        "/recommendations/active"
                    );


                const returnedActiveProject =
                    activeProjectResponse.data;

                const normalizedTitle = (title: string) =>
                    title.trim().replace(/\s+/g, " ").toLowerCase();

                const activeProjectIsCompleted =
                    returnedActiveProject != null &&
                    loadedHistory.some(
                        (completed) =>
                            normalizedTitle(completed.title) ===
                            normalizedTitle(returnedActiveProject.title)
                    );


                if (returnedActiveProject && !activeProjectIsCompleted) {

                    setActiveProject(
                        returnedActiveProject
                    );

                    setSelectedProjectId(
                        returnedActiveProject.id
                    );


                    setProgressLoading(true);

                    try {

                        const progressResponse =
                            await getTaskProgress();

                        setProgress(
                            progressResponse
                        );

                    } catch (progressError) {

                        console.error(
                            "Failed to load project progress:",
                            progressError
                        );

                    } finally {

                        setProgressLoading(false);

                    }

                } else {

                    setActiveProject(null);
                    setSelectedProjectId(null);
                    setProgress(null);

                }

            } catch (error) {

                console.error(error);

                setHistoryLoading(false);

            } finally {

                setLoading(false);

                setRecommendationLoading(false);

            }
        }


        fetchData();

    }, []);


    async function handleSelectProject(
        recommendationId: number
    ) {

        try {

            setSelectingProjectId(
                recommendationId
            );

            await api.post(
                `/recommendations/select/${recommendationId}`
            );


            const selectedProject =
                recommendations.find(
                    (project) =>
                        project.id ===
                        recommendationId
                ) ?? null;


            setSelectedProjectId(
                recommendationId
            );

            setActiveProject(
                selectedProject
            );

            setProgressLoading(true);

            try {

                const progressResponse =
                    await getTaskProgress();

                setProgress(
                    progressResponse
                );

            } catch (progressError) {

                console.error(
                    "Selected project progress could not be refreshed:",
                    progressError
                );

                setProgress(null);

            } finally {

                setProgressLoading(false);

            }


            try {

                const [
                    historyResponse,
                    historyStatsResponse
                ] = await Promise.all([
                    getProjectHistory(),
                    getProjectHistoryStats()
                ]);

                setHistory(
                    historyResponse
                );

                setHistoryStats(
                    historyStatsResponse
                );

            } catch (historyError) {

                console.error(
                    "Failed to refresh project history:",
                    historyError
                );

            }

        } catch (error) {

            console.error(error);

            const errorMessage =
                (error as any)?.response?.data?.message ??
                "Failed to select project. Please try again.";

            alert(
                errorMessage
            );

        } finally {

            setSelectingProjectId(null);

        }

    }


    if (loading) {

        return (
            <main className="dashboard-state">
                Curating your project space…
            </main>
        );

    }


    if (!profile) {

        return (
            <main className="dashboard-state">
                Failed to load profile.
            </main>
        );

    }


    if (!profile.profileCompleted) {

        return (
            <main className="dashboard-state">

                <section className="dashboard-empty-card">

                    <p className="dashboard-eyebrow">
                        PROJECTPATH AI
                    </p>

                    <h1>
                        Your project path starts with your profile.
                    </h1>

                    <p>
                        Tell us about your skills, goals, and
                        interests so we can recommend work that
                        fits you.
                    </p>

                    <Link
                        className="dashboard-button"
                        to="/profile"
                    >
                        Complete profile
                        <span>→</span>
                    </Link>

                </section>

            </main>
        );

    }


    const firstName =
    profile.fullName?.trim().split(/\s+/).filter(Boolean)[0] || "there";

const profileStrengthFields = [
    profile.bio,
    profile.goals,
    profile.interests,
    profile.timeAvailability,
    profile.githubUrl || profile.linkedinUrl,
];

const profileStrength = profileStrengthFields.filter(
    (field) => typeof field === "string" && field.trim().length > 0
).length;

const profileStrengthLabel =
    `${Math.round(
        (profileStrength / profileStrengthFields.length) * 100
    )}%`;

    const githubUrl = getSafeExternalUrl(profile.githubUrl);
    const linkedinUrl = getSafeExternalUrl(profile.linkedinUrl);

    const progressPercentage =
        progress?.progressPercentage ?? 0;


    const completedTasks =
        progress?.completedTasks ?? 0;


    const totalTasks =
        progress?.totalTasks ?? 0;


    const completedProjects =
        historyStats?.completedProjects ??
        history.length;


    const totalSkillGains =
        historyStats?.totalSkillGains ??
        0;


    return (

        <main className="dashboard-page terracotta-dashboard">

            <header className="dashboard-header">

                <Link
                    className="dashboard-brand"
                    to="/dashboard"
                >
                    <span>✦</span>
                    ProjectPath AI
                </Link>


                <nav>

                    <Link
                        className="active"
                        to="/dashboard"
                    >
                        Dashboard
                    </Link>

                    <Link to="/history">
                        History
                    </Link>

                    <Link to="/roadmap">
                        Roadmap
                    </Link>

                    <Link to="/profile">
                        Profile
                    </Link>

                </nav>


                <Link
                    className="dashboard-profile-link"
                    to="/profile"
                    aria-label="View profile"
                >
                    {firstName
                        .slice(0, 1)
                        .toUpperCase()}
                </Link>

            </header>


            <div className="dashboard-shell">

                <section className="dashboard-hero">

                    <p className="dashboard-eyebrow">
                        YOUR CURATED SPACE
                    </p>

                    <h1>
                        Hello, {firstName}.
                    </h1>

                    <p>
                        Ready to build something meaningful?
                    </p>

                </section>


                <section
                    className="dashboard-metrics"
                    aria-label="Dashboard summary"
                >

                    <article>

                        <span className="metric-icon">
                            ✦
                        </span>

                        <p>
                            Profile strength
                        </p>

                        <strong>
                            {profileStrengthLabel}
                        </strong>

                        <small>
                            {profileStrength < 5
                                ? "A few details can make it stronger."
                                : "Your profile is ready to guide recommendations."}
                        </small>

                    </article>


                    <article>

                        <span className="metric-icon">
                            ◌
                        </span>

                        <p>
                            Experience level
                        </p>

                        <strong className="metric-word">
                            {profile.experienceLevel || "—"}
                        </strong>

                        <small>
                            Projects are tailored to your level.
                        </small>

                    </article>


                    <article>

                        <span className="metric-icon">
                            ✓
                        </span>

                        <p>
                            Projects completed
                        </p>

                        <strong>
                            {completedProjects}
                        </strong>

                        <small>
                            Completed projects in your history.
                        </small>

                    </article>


                    <article>

                        <span className="metric-icon">
                            ↗
                        </span>

                        <p>
                            Skills gained
                        </p>

                        <strong>
                            {totalSkillGains}
                        </strong>

                        <small>
                            Skills developed through completed projects.
                        </small>

                    </article>

                </section>


                {activeProject && (

                    <section
                        className="active-project-card"
                        aria-label="Active project progress"
                    >

                        <div className="active-project-header">

                            <div>

                                <p className="dashboard-eyebrow">
                                    ACTIVE PROJECT
                                </p>

                                <h2>
                                    {activeProject.title}
                                </h2>

                                <span
                                    className={`difficulty difficulty-${(
                                        activeProject.difficulty ?? "unknown"
                                    ).toLowerCase()}`}
                                >
                                    {activeProject.difficulty ??
                                        "Not specified"}
                                </span>

                            </div>


                            <div className="active-project-percentage">

                                <strong>
                                    {progressLoading
                                        ? "—"
                                        : `${progressPercentage}%`}
                                </strong>

                                <span>
                                    complete
                                </span>

                            </div>

                        </div>


                        <div className="active-project-progress-track">

                            <div
                                className="active-project-progress-fill"
                                style={{
                                    width: `${progressPercentage}%`,
                                }}
                            />

                        </div>


                        <div className="active-project-footer">

                            <span>
                                {progressLoading
                                    ? "Loading progress..."
                                    : totalTasks > 0
                                        ? `${completedTasks} / ${totalTasks} tasks completed`
                                        : "Roadmap not started yet"}
                            </span>


                            <Link
                                className="active-project-roadmap-link"
                                to="/roadmap"
                            >
                                Open roadmap →
                            </Link>

                        </div>

                    </section>

                )}


                <section
                    className="history-section"
                    aria-label="Project history"
                >

                    <div className="section-heading">

                        <div>

                            <p className="dashboard-eyebrow">
                                YOUR JOURNEY
                            </p>

                            <h2>
                                Project history
                            </h2>

                        </div>

                        <span>
                            {completedProjects} completed
                        </span>

                    </div>


                    {historyLoading ? (

                        <div className="dashboard-note">
                            Loading your project history…
                        </div>

                    ) : history.length === 0 ? (

                        <div className="dashboard-note history-empty">

                            <strong>
                                Your completed projects will appear here.
                            </strong>

                            <span>
                                Finish a project to start building your history.
                            </span>

                        </div>

                    ) : (

                        <div className="history-list">

                            {history.map(
                                (project) => (

                                    <HistoryCard
                                        key={project.id}
                                        project={project}
                                    />

                                )
                            )}

                        </div>

                    )}

                </section>


                <div className="dashboard-content">

                    <section className="recommendations-section">

                        <div className="section-heading">

                            <div>

                                <p className="dashboard-eyebrow">
                                    MADE FOR YOUR GOALS
                                </p>

                                <h2>
                                    Recommended projects
                                </h2>

                            </div>

                            <span>
                                {recommendations.length} matches
                            </span>

                        </div>


                        {recommendationLoading ? (

                            <div className="dashboard-note">
                                Generating recommendations…
                            </div>

                        ) : recommendations.length === 0 ? (

                            <div className="dashboard-note">
                                No project recommendations are
                                available yet.
                            </div>

                        ) : (

                            <div className="project-list">

                                {recommendations.map(
                                    (project) => (

                                        <ProjectCard
                                            key={project.id}
                                            project={project}
                                            selected={
                                                selectedProjectId ===
                                                project.id
                                            }
                                            selecting={
                                                selectingProjectId ===
                                                project.id
                                            }
                                            onSelect={
                                                handleSelectProject
                                            }
                                        />

                                    )
                                )}

                            </div>

                        )}

                    </section>


                    <aside className="dashboard-sidebar">

                        <section className="sidebar-card sidebar-card-tinted">

                            <p className="dashboard-eyebrow">
                                YOUR PROFILE
                            </p>

                            <h3>
                                Built around you.
                            </h3>

                            <dl>

                                <div>

                                    <dt>
                                        Goals
                                    </dt>

                                    <dd>
                                       <dd>
                                        {profile.goals?.trim() || "Add your goals"}
</dd>
                                    </dd>

                                </div>


                                <div>

                                    <dt>
                                        Interests
                                    </dt>

                                    <dd>
                                        {profile.interests?.trim() || "Add your interests"}
                                    </dd>

                                </div>


                                <div>

                                    <dt>
                                        Availability
                                    </dt>

                                    <dd>
                                        {profile.timeAvailability?.trim() ||
                                            "Add your availability"}
                                    </dd>

                                </div>

                            </dl>


                            <Link
                                className="dashboard-outline-button"
                                to="/profile"
                            >
                                Update profile
                            </Link>

                        </section>


                        <section className="sidebar-card">

                            <p className="dashboard-eyebrow">
                                YOUR LINKS
                            </p>

                            <h3>
                                Your professional home.
                            </h3>


                            <div className="link-stack">

                               {githubUrl ? (
    <a
        href={githubUrl}
        target="_blank"
        rel="noopener noreferrer"
    >
        GitHub ↗
    </a>
) : (
    <span>
        GitHub not added
    </span>
)}

{linkedinUrl ? (
    <a
        href={linkedinUrl}
        target="_blank"
        rel="noopener noreferrer"
    >
        LinkedIn ↗
    </a>
) : (
    <span>
        LinkedIn not added
    </span>
)}

                            </div>

                        </section>

                    </aside>

                </div>

            </div>

        </main>
    );

}


function HistoryCard({
    project,
}: {
    project: ProjectHistoryResponse;
}) {

    const completedDate =
        new Date(
            project.completedAt
        ).toLocaleDateString(
            undefined,
            {
                day: "numeric",
                month: "short",
                year: "numeric",
            }
        );


    return (

        <article className="history-card">

            <div className="history-card-header">

                <div>

                    <p className="history-completed-label">
                        COMPLETED {completedDate}
                    </p>

                    <h3>
                        {project.title}
                    </h3>

                </div>


                {project.difficulty && (

                    <span
                        className={`difficulty difficulty-${(
                            project.difficulty
                        ).toLowerCase()}`}
                    >
                        {project.difficulty}
                    </span>

                )}

            </div>


            {project.description && (

                <p className="history-description">
                    {project.description}
                </p>

            )}


            {project.skillsGained.length > 0 && (

                <div className="history-skills">

                    <span className="history-skills-label">
                        Skills gained
                    </span>

                    <div className="tag-row">

                        {project.skillsGained.map(
                            (skill, index) => (

                                <span key={index}>
                                    {skill}
                                </span>

                            )
                        )}

                    </div>

                </div>

            )}

        </article>

    );

}


function ProjectCard({
    project,
    selected,
    selecting,
    onSelect,
}: {
    project: ProjectRecommendation;
    selected: boolean;
    selecting: boolean;
    onSelect: (id: number) => void;
}) {

    const [expanded, setExpanded] =
        useState(false);


    return (

        <article
            className={`project-card ${
                selected
                    ? "project-card-selected"
                    : ""
            }`}
        >

            <div className="project-card-top">

                <div className="project-card-heading">

                    <h3>
                        {project.title}
                    </h3>

                    <p className="project-description">
                        {project.description}
                    </p>

                </div>


                <span
                    className={`difficulty difficulty-${(
                        project.difficulty ?? "unknown"
                    ).toLowerCase()}`}
                >
                    {project.difficulty ?? "Not specified"}
                </span>

            </div>


            <div className="project-meta">

                <span>
                    ⌛ {project.estimatedTime.totalWeeks} week
                    {project.estimatedTime.totalWeeks === 1
                        ? ""
                        : "s"}
                </span>

                <span>
                    {project.estimatedTime.learningHours +
                        project.estimatedTime.buildHours}
                    h total
                </span>

            </div>


            <div className="tag-row">

                {project.technologies
                    .slice(0, 4)
                    .map(
                        (technology, index) => (

                            <span key={index}>
                                {technology}
                            </span>

                        )
                    )}

                {project.technologies.length > 4 && (
                    <span>
                        +{project.technologies.length - 4}
                    </span>
                )}

            </div>


            <div className="project-card-actions">

                <button
                    type="button"
                    className="project-details-toggle"
                    onClick={() =>
                        setExpanded(
                            (current) => !current
                        )
                    }
                    aria-expanded={expanded}
                >
                    {expanded
                        ? "Hide details"
                        : "View details"}

                    <span>
                        {expanded ? "↑" : "↓"}
                    </span>
                </button>


                <button
                    type="button"
                    className={`select-project-button ${
                        selected
                            ? "selected"
                            : ""
                    }`}
                    onClick={() =>
                        onSelect(project.id)
                    }
                    disabled={selecting || selected}
                >
                    {selecting
                        ? "Selecting..."
                        : selected
                            ? "Selected ✓"
                            : "Select Project"}
                </button>

            </div>


            {expanded && (

                <div className="project-details">

                    <section>

                        <h4>
                            Why it fits
                        </h4>

                        <ul>

                            {project.whyItFits.map(
                                (reason, index) => (

                                    <li key={index}>
                                        {reason}
                                    </li>

                                )
                            )}

                        </ul>

                    </section>


                    <section>

                        <h4>
                            You will learn
                        </h4>

                        <ul>

                            {project.youWillLearn.map(
                                (item, index) => (

                                    <li key={index}>
                                        {item}
                                    </li>

                                )
                            )}

                        </ul>

                    </section>


                    {project.skillGaps.length > 0 && (

                        <section className="project-details-full">

                            <h4>
                                Growth opportunities
                            </h4>

                            <div className="tag-row">

                                {project.skillGaps.map(
                                    (skill, index) => (

                                        <span key={index}>
                                            {skill}
                                        </span>

                                    )
                                )}

                            </div>

                        </section>

                    )}


                    <p className="feasibility">

                        <strong>
                            Why this is feasible
                        </strong>

                        {project.feasibilitySummary}

                    </p>

                </div>

            )}


            <div className="project-roadmap-action">

                {selected ? (

                    <Link
                        className="project-roadmap-button"
                        to="/roadmap"
                    >
                        Explore the full roadmap
                        <span>→</span>
                    </Link>

                ) : (

                    <span className="project-roadmap-hint">
                        Select this project to open its roadmap.
                    </span>

                )}

            </div>

        </article>

    );

}