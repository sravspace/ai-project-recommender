import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import api from "../api/axios";
import "./EditProfilePage.css";

interface Profile {
    fullName: string;
    bio: string;
    experienceLevel: string;
    goals: string;
    interests: string;
    timeAvailability: string;
    githubUrl: string;
    linkedinUrl: string;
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
        category: skill.category,
    }));
}

export default function EditProfilePage() {
    const navigate = useNavigate();

    const [profile, setProfile] = useState<Profile>({
        fullName: "",
        bio: "",
        experienceLevel: "",
        goals: "",
        interests: "",
        timeAvailability: "",
        githubUrl: "",
        linkedinUrl: "",
    });

    const [skills, setSkills] = useState<Skill[]>([]);
    const [selectedSkillId, setSelectedSkillId] = useState("");
    const [selectedSkills, setSelectedSkills] = useState<Skill[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [addingSkill, setAddingSkill] = useState(false);

    const [profileLoadError, setProfileLoadError] = useState(false);
    const [skillsLoadError, setSkillsLoadError] = useState(false);
    const [userSkillsLoadError, setUserSkillsLoadError] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function loadData() {
            try {
                const profileRequest = api.get("/profile/me");
                const skillsRequest = api.get("/skills");
                const userSkillsRequest = api.get("/profile/skills");

                const [profileResult, skillsResult, userSkillsResult] =
                    await Promise.allSettled([
                        profileRequest,
                        skillsRequest,
                        userSkillsRequest,
                    ]);

                if (!isMounted) {
                    return;
                }

                if (profileResult.status === "fulfilled") {
                    setProfile({
                        fullName: profileResult.value.data.fullName ?? "",
                        bio: profileResult.value.data.bio ?? "",
                        experienceLevel:
                            profileResult.value.data.experienceLevel ?? "",
                        goals: profileResult.value.data.goals ?? "",
                        interests: profileResult.value.data.interests ?? "",
                        timeAvailability:
                            profileResult.value.data.timeAvailability ?? "",
                        githubUrl: profileResult.value.data.githubUrl ?? "",
                        linkedinUrl:
                            profileResult.value.data.linkedinUrl ?? "",
                    });
                } else {
                    setProfileLoadError(true);
                }

                if (skillsResult.status === "fulfilled") {
                    setSkills(skillsResult.value.data);
                } else {
                    setSkillsLoadError(true);
                }

                if (userSkillsResult.status === "fulfilled") {
                    const userSkills: UserSkillResponse[] =
                        userSkillsResult.value.data;

                    setSelectedSkills(mapUserSkills(userSkills));
                } else {
                    setUserSkillsLoadError(true);
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        loadData();

        return () => {
            isMounted = false;
        };
    }, []);

    function handleChange(field: keyof Profile, value: string) {
        setProfile((current) => ({
            ...current,
            [field]: value,
        }));
    }

    async function handleSave() {
        if (saving) {
            return;
        }

        if (!profile.fullName.trim()) {
            alert("Full name cannot be blank.");
            return;
        }

        try {
            setSaving(true);

            const updatedProfile: Profile = {
                ...profile,
                fullName: profile.fullName.trim(),
                bio: profile.bio.trim(),
                goals: profile.goals.trim(),
                interests: profile.interests.trim(),
                timeAvailability: profile.timeAvailability.trim(),
                githubUrl: profile.githubUrl.trim(),
                linkedinUrl: profile.linkedinUrl.trim(),
            };

            await api.put("/profile", updatedProfile);

            navigate("/profile");
        } catch {
            alert("Failed to update profile. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    async function handleAddSkill() {
        if (!selectedSkillId || addingSkill) {
            return;
        }

        const skillId = Number(selectedSkillId);

        if (!Number.isFinite(skillId)) {
            alert("Please select a valid skill.");
            return;
        }

        if (selectedSkills.some((skill) => skill.id === skillId)) {
            alert("You have already added this skill.");
            return;
        }

        try {
            setAddingSkill(true);

            await api.post("/profile/skills", {
                skillId,
                proficiency: "BEGINNER",
            });

            const mySkillsResponse = await api.get("/profile/skills");

            const userSkills: UserSkillResponse[] =
                mySkillsResponse.data;

            setSelectedSkills(mapUserSkills(userSkills));
            setSelectedSkillId("");
            setUserSkillsLoadError(false);
        } catch {
            alert("Failed to add skill. Please try again.");
        } finally {
            setAddingSkill(false);
        }
    }

    if (loading) {
        return (
            <main className="edit-profile-state">
                Loading your profile...
            </main>
        );
    }

    if (profileLoadError) {
        return (
            <main className="edit-profile-state">
                <p>Failed to load your profile.</p>

                <button
                    type="button"
                    onClick={() => window.location.reload()}
                >
                    Retry
                </button>
            </main>
        );
    }

    return (
        <main className="edit-profile-page">
            <header className="edit-profile-header">
                <Link
                    className="edit-profile-brand"
                    to="/dashboard"
                >
                    <span>✦</span>
                    ProjectPath AI
                </Link>

                <nav className="edit-profile-nav">
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/history">History</Link>
                    <Link to="/roadmap">Roadmap</Link>

                    <Link
                        className="active"
                        to="/profile"
                    >
                        Profile
                    </Link>
                </nav>

                <div className="edit-profile-header-spacer" />
            </header>

            <div className="edit-profile-shell">
                <section className="edit-profile-top">
                    <div>
                        <p className="edit-profile-eyebrow">
                            PROFILE SETTINGS
                        </p>

                        <h1>Edit Profile</h1>

                        <p className="edit-profile-intro">
                            Keep your profile updated so your
                            recommendations continue to match
                            where you're headed.
                        </p>
                    </div>
                </section>

                {/* BASIC INFORMATION */}

                <section className="edit-profile-card">
                    <div className="edit-profile-section">
                        <p className="edit-profile-eyebrow">
                            BASIC INFORMATION
                        </p>

                        <h2>Tell us about yourself</h2>

                        <div className="edit-profile-form-grid">
                            <div className="edit-profile-field full">
                                <label htmlFor="fullName">
                                    Full Name
                                </label>

                                <input
                                    id="fullName"
                                    type="text"
                                    value={profile.fullName}
                                    onChange={(event) =>
                                        handleChange(
                                            "fullName",
                                            event.target.value
                                        )
                                    }
                                    placeholder="Your full name"
                                    disabled={saving}
                                    maxLength={100}
                                />
                            </div>

                            <div className="edit-profile-field full">
                                <label htmlFor="bio">
                                    Bio
                                </label>

                                <textarea
                                    id="bio"
                                    value={profile.bio}
                                    onChange={(event) =>
                                        handleChange(
                                            "bio",
                                            event.target.value
                                        )
                                    }
                                    rows={4}
                                    placeholder="Tell us a little about yourself."
                                    disabled={saving}
                                    maxLength={500}
                                />
                            </div>

                            <div className="edit-profile-field">
                                <label htmlFor="experienceLevel">
                                    Experience Level
                                </label>

                                <select
                                    id="experienceLevel"
                                    value={profile.experienceLevel}
                                    onChange={(event) =>
                                        handleChange(
                                            "experienceLevel",
                                            event.target.value
                                        )
                                    }
                                    disabled={saving}
                                >
                                    <option value="">
                                        Select experience
                                    </option>

                                    <option value="BEGINNER">
                                        Beginner
                                    </option>

                                    <option value="INTERMEDIATE">
                                        Intermediate
                                    </option>

                                    <option value="ADVANCED">
                                        Advanced
                                    </option>
                                </select>
                            </div>

                            <div className="edit-profile-field">
                                <label htmlFor="timeAvailability">
                                    Time Availability
                                </label>

                                <input
                                    id="timeAvailability"
                                    type="text"
                                    value={profile.timeAvailability}
                                    onChange={(event) =>
                                        handleChange(
                                            "timeAvailability",
                                            event.target.value
                                        )
                                    }
                                    placeholder="e.g. 8 hours/week"
                                    disabled={saving}
                                    maxLength={100}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* DIRECTION */}

                <section className="edit-profile-card">
                    <div className="edit-profile-section">
                        <p className="edit-profile-eyebrow">
                            DIRECTION
                        </p>

                        <h2>What are you working toward?</h2>

                        <div className="edit-profile-form-grid">
                            <div className="edit-profile-field">
                                <label htmlFor="goals">
                                    Goals
                                </label>

                                <textarea
                                    id="goals"
                                    value={profile.goals}
                                    onChange={(event) =>
                                        handleChange(
                                            "goals",
                                            event.target.value
                                        )
                                    }
                                    rows={4}
                                    placeholder="e.g. Become a cybersecurity engineer"
                                    disabled={saving}
                                    maxLength={2000}
                                />
                            </div>

                            <div className="edit-profile-field">
                                <label htmlFor="interests">
                                    Interests
                                </label>

                                <textarea
                                    id="interests"
                                    value={profile.interests}
                                    onChange={(event) =>
                                        handleChange(
                                            "interests",
                                            event.target.value
                                        )
                                    }
                                    rows={4}
                                    placeholder="e.g. Security, AI, cloud"
                                    disabled={saving}
                                    maxLength={2000}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* SKILLS */}

                <section className="edit-profile-card">
                    <div className="edit-profile-section">
                        <p className="edit-profile-eyebrow">
                            SKILLS
                        </p>

                        <h2>What you already know</h2>

                        {skillsLoadError && (
                            <p className="edit-profile-muted">
                                Failed to load available skills.
                            </p>
                        )}

                        {userSkillsLoadError && (
                            <p className="edit-profile-muted">
                                Failed to load your saved skills.
                            </p>
                        )}

                        <div className="edit-profile-skill-add">
                            <select
                                value={selectedSkillId}
                                onChange={(event) =>
                                    setSelectedSkillId(
                                        event.target.value
                                    )
                                }
                                disabled={addingSkill || skillsLoadError}
                            >
                                <option value="">
                                    Select a skill
                                </option>

                                {skills
                                    .filter(
                                        (skill) =>
                                            !selectedSkills.some(
                                                (selected) =>
                                                    selected.id === skill.id
                                            )
                                    )
                                    .map((skill) => (
                                        <option
                                            key={skill.id}
                                            value={skill.id}
                                        >
                                            {skill.name}
                                            {skill.category
                                                ? ` (${skill.category})`
                                                : ""}
                                        </option>
                                    ))}
                            </select>

                            <button
                                type="button"
                                onClick={handleAddSkill}
                                disabled={
                                    !selectedSkillId ||
                                    addingSkill ||
                                    skillsLoadError
                                }
                            >
                                {addingSkill
                                    ? "Adding..."
                                    : "Add Skill"}
                            </button>
                        </div>

                        <div className="edit-profile-skill-list">
                            {selectedSkills.length === 0 ? (
                                <p className="edit-profile-muted">
                                    No skills added yet.
                                </p>
                            ) : (
                                selectedSkills.map((skill) => (
                                    <div
                                        className="edit-profile-skill"
                                        key={skill.id}
                                    >
                                        <div>
                                            <strong>
                                                {skill.name}
                                            </strong>

                                            {skill.category && (
                                                <span>
                                                    {skill.category}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                {/* PROFESSIONAL LINKS */}

                <section className="edit-profile-card">
                    <div className="edit-profile-section">
                        <p className="edit-profile-eyebrow">
                            PROFESSIONAL LINKS
                        </p>

                        <h2>Where can people find your work?</h2>

                        <div className="edit-profile-form-grid">
                            <div className="edit-profile-field">
                                <label htmlFor="githubUrl">
                                    GitHub URL
                                </label>

                                <input
                                    id="githubUrl"
                                    type="url"
                                    value={profile.githubUrl}
                                    onChange={(event) =>
                                        handleChange(
                                            "githubUrl",
                                            event.target.value
                                        )
                                    }
                                    placeholder="https://github.com/..."
                                    disabled={saving}
                                    maxLength={2048}
                                />
                            </div>

                            <div className="edit-profile-field">
                                <label htmlFor="linkedinUrl">
                                    LinkedIn URL
                                </label>

                                <input
                                    id="linkedinUrl"
                                    type="url"
                                    value={profile.linkedinUrl}
                                    onChange={(event) =>
                                        handleChange(
                                            "linkedinUrl",
                                            event.target.value
                                        )
                                    }
                                    placeholder="https://linkedin.com/in/..."
                                    disabled={saving}
                                    maxLength={2048}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* ACTIONS */}

                <div className="edit-profile-actions">
                    <Link
                        className="edit-profile-secondary-button"
                        to="/profile"
                    >
                        Cancel
                    </Link>

                    <button
                        type="button"
                        className="edit-profile-save-button"
                        onClick={handleSave}
                        disabled={saving}
                    >
                        {saving ? "Saving..." : "Save Changes"}

                        {!saving && <span>→</span>}
                    </button>
                </div>
            </div>
        </main>
    );
}