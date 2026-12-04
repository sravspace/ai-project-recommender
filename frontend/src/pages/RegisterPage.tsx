import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../api/axios";
import "./RegisterPage.css";

export default function RegisterPage() {
    const navigate = useNavigate();

    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    return (
        <main className="register-page">
            <form
                className="register-card"
                onSubmit={async (e) => {
                    e.preventDefault();

                    if (isLoading) {
                        return;
                    }

                    if (password !== confirmPassword) {
                        alert("Passwords do not match.");
                        return;
                    }

                    setIsLoading(true);

                    try {
                        await api.post("/auth/register", {
                            email: email.trim(),
                            password,
                            fullName: fullName.trim(),
                        });

                        alert("Registration successful. Please log in.");
                        navigate("/login");
                    } catch {
                        alert(
                            "Registration failed. Please check your details and try again."
                        );
                    } finally {
                        setIsLoading(false);
                    }
                }}
            >
                {/* BRAND */}

                <div className="register-brand">
                    <div className="register-brand-logo">
                        <span aria-hidden="true">✦</span>
                        ProjectPath AI
                    </div>

                    <h1>Create your path.</h1>

                    <p className="register-subtitle">
                        Create an account to start building with direction.
                    </p>
                </div>

                {/* FORM */}

                <div className="register-form">
                    {/* Full Name */}

                    <div className="register-field">
                        <label htmlFor="fullName">
                            Full Name
                        </label>

                        <input
                            id="fullName"
                            name="fullName"
                            type="text"
                            placeholder="Your full name"
                            value={fullName}
                            onChange={(e) =>
                                setFullName(e.target.value)
                            }
                            required
                            disabled={isLoading}
                        />
                    </div>

                    {/* Email */}

                    <div className="register-field">
                        <label htmlFor="email">
                            Email Address
                        </label>

                        <input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) =>
                                setEmail(e.target.value)
                            }
                            required
                            disabled={isLoading}
                        />
                    </div>

                    {/* Password */}

                    <div className="register-field">
                        <label htmlFor="password">
                            Password
                        </label>

                        <input
                            id="password"
                            name="password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) =>
                                setPassword(e.target.value)
                            }
                            required
                            disabled={isLoading}
                        />
                    </div>

                    {/* Confirm Password */}

                    <div className="register-field">
                        <label htmlFor="confirmPassword">
                            Confirm Password
                        </label>

                        <input
                            id="confirmPassword"
                            name="confirmPassword"
                            type="password"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) =>
                                setConfirmPassword(e.target.value)
                            }
                            required
                            disabled={isLoading}
                        />
                    </div>

                    {/* Submit */}

                    <button
                        className="register-button"
                        type="submit"
                        disabled={isLoading}
                    >
                        <span>
                            {isLoading
                                ? "CREATING ACCOUNT..."
                                : "CREATE ACCOUNT"}
                        </span>

                        <span
                            className="register-button-arrow"
                            aria-hidden="true"
                        >
                            →
                        </span>
                    </button>
                </div>

                {/* LOGIN */}

                <div className="register-login">
                    <button
                        type="button"
                        className="register-login-link"
                        onClick={() => navigate("/login")}
                        disabled={isLoading}
                    >
                        Already have an account? Sign in
                    </button>
                </div>
            </form>
        </main>
    );
}