import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import api from "../api/axios";
import "./ProfilePage.css";

interface Profile {
    fullName: string | null;
    bio: string | null;
    experienceLevel: string | null;
    goals: string | null;
    interests: string | null;
    timeAvailability: string | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
}

interface Skill {
    id: number;
    name: string;
    category: string;
}

interface UserSkillResponse {
    skillId: number;
    skillName: string;
    category: string;
}

function mapUserSkills(userSkills: UserSkillResponse[]): Skill[] {
    return userSkills.map((skill) => ({
        id: skill.skillId,
        name: skill.skillName,
        category: skill.category ?? "",
    }));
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

export default function ProfilePage() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [selectedSkills, setSelectedSkills] = useState<Skill[]>([]);

    const [loading, setLoading] = useState(true);
    const [profileError, setProfileError] = useState(false);
    const [skillsError, setSkillsError] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function loadProfile() {
            const [profileResult, skillsResult] =
                await Promise.allSettled([
                    api.get("/profile/me"),
                    api.get("/profile/skills"),
                ]);

            if (!isMounted) {
                return;
            }

            if (profileResult.status === "fulfilled") {
                setProfile(profileResult.value.data);
            } else {
                setProfileError(true);
            }

            if (skillsResult.status === "fulfilled") {
                const userSkills: UserSkillResponse[] =
                    skillsResult.value.data;

                setSelectedSkills(mapUserSkills(userSkills));
            } else {
                setSkillsError(true);
            }

            setLoading(false);
        }

        loadProfile();

        return () => {
            isMounted = false;
        };
    }, []);

    if (loading) {
        return (
            <main className="profile-state">
                Loading your profile...
            </main>
        );
    }

    if (profileError || !profile) {
        return (
            <main className="profile-state">
                <p>Failed to load profile.</p>

                <button
                    type="button"
                    onClick={() => window.location.reload()}
                >
                    Retry
                </button>
            </main>
        );
    }

    const fullName = profile.fullName?.trim() ?? "";

    const initials =
        fullName
            .split(/\s+/)
            .filter(Boolean)
            .map((name) => name.charAt(0))
            .join("")
            .slice(0, 2)
            .toUpperCase() || "U";

    const githubUrl = getSafeExternalUrl(profile.githubUrl);
    const linkedinUrl = getSafeExternalUrl(profile.linkedinUrl);

    return (
        <main className="profile-page">
            <header className="profile-header">
                <Link
                    className="profile-brand"
                    to="/dashboard"
                >
                    <span>✦</span>
                    ProjectPath AI
                </Link>

                <nav className="profile-nav">
                    <Link to="/dashboard">
                        Dashboard
                    </Link>

                    <Link to="/history">
                        History
                    </Link>

                    <Link to="/roadmap">
                        Roadmap
                    </Link>

                    <Link
                        className="active"
                        to="/profile"
                    >
                        Profile
                    </Link>
                </nav>

                <div className="profile-header-spacer" />
            </header>

            <div className="profile-shell">
                <section className="profile-hero">
                    <div className="profile-avatar">
                        {initials}
                    </div>

                    <div className="profile-identity">
                        <p className="profile-eyebrow">
                            YOUR PROFILE
                        </p>

                        <h1>
                            {fullName || "Your Profile"}
                        </h1>

                        <p className="profile-experience">
                            {profile.experienceLevel ||
                                "Experience level not specified"}
                        </p>
                    </div>

                    <Link
                        className="profile-edit-button"
                        to="/profile/edit"
                    >
                        Edit Profile
                        <span>→</span>
                    </Link>
                </section>

                <section className="profile-bio-card">
                    <p className="profile-eyebrow">
                        ABOUT
                    </p>

                    <p className="profile-bio">
                        {profile.bio?.trim() ||
                            "No bio added yet."}
                    </p>
                </section>

                <div className="profile-grid">
                    <section className="profile-card">
                        <p className="profile-eyebrow">
                            GOALS
                        </p>

                        <h2>
                            What you're working toward
                        </h2>

                        <p className="profile-card-text">
                            {profile.goals?.trim() ||
                                "No goals added yet."}
                        </p>
                    </section>

                    <section className="profile-card">
                        <p className="profile-eyebrow">
                            INTERESTS
                        </p>

                        <h2>
                            What interests you
                        </h2>

                        <p className="profile-card-text">
                            {profile.interests?.trim() ||
                                "No interests added yet."}
                        </p>
                    </section>

                    <section className="profile-card">
                        <p className="profile-eyebrow">
                            AVAILABILITY
                        </p>

                        <h2>
                            Time available
                        </h2>

                        <p className="profile-card-text">
                            {profile.timeAvailability?.trim() ||
                                "No availability added yet."}
                        </p>
                    </section>

                    <section className="profile-card">
                        <p className="profile-eyebrow">
                            EXPERIENCE
                        </p>

                        <h2>
                            Current level
                        </h2>

                        <p className="profile-card-text">
                            {profile.experienceLevel ||
                                "Not specified"}
                        </p>
                    </section>
                </div>

                <section className="profile-card profile-skills-card">
                    <div className="profile-section-heading">
                        <div>
                            <p className="profile-eyebrow">
                                SKILLS
                            </p>

                            <h2>
                                What you bring with you
                            </h2>
                        </div>

                        <span>
                            {selectedSkills.length}{" "}
                            {selectedSkills.length === 1
                                ? "skill"
                                : "skills"}
                        </span>
                    </div>

                    {skillsError ? (
                        <p className="profile-card-text">
                            Failed to load your skills.
                        </p>
                    ) : selectedSkills.length === 0 ? (
                        <p className="profile-card-text">
                            No skills added yet.
                        </p>
                    ) : (
                        <div className="profile-skill-list">
                            {selectedSkills.map((skill) => (
                                <div
                                    className="profile-skill"
                                    key={skill.id}
                                >
                                    <strong>
                                        {skill.name}
                                    </strong>

                                    {skill.category && (
                                        <span>
                                            {skill.category}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="profile-card profile-links-card">
                    <p className="profile-eyebrow">
                        PROFESSIONAL LINKS
                    </p>

                    <h2>
                        Your professional home
                    </h2>

                    <div className="profile-links">
                        {githubUrl ? (
                            <a
                                href={githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span>GitHub</span>
                                <strong>↗</strong>
                            </a>
                        ) : (
                            <span className="profile-link-disabled">
                                GitHub not added
                            </span>
                        )}

                        {linkedinUrl ? (
                            <a
                                href={linkedinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span>LinkedIn</span>
                                <strong>↗</strong>
                            </a>
                        ) : (
                            <span className="profile-link-disabled">
                                LinkedIn not added
                            </span>
                        )}
                    </div>
                </section>
            </div>
        </main>
    );
} 

