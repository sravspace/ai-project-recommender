import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import "./LoginPage.css";

export default function LoginPage() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    return (
        <main className="login-page">
            <form
                className="login-card"
                onSubmit={async (e) => {
                    e.preventDefault();

                    if (isLoading) {
                        return;
                    }

                    setIsLoading(true);

                    try {
                        const response = await api.post("/auth/login", {
                            email: email.trim(),
                            password,
                        });

                        login(response.data.token);
                        navigate("/dashboard");
                    } catch {
                        alert("Invalid email or password.");
                    } finally {
                        setIsLoading(false);
                    }
                }}
            >
                {/* BRAND + HEADING */}

                <div className="login-brand">
                    <div className="login-brand-logo">
                        <span aria-hidden="true">✦</span>
                        ProjectPath AI
                    </div>

                    <h1>Build with direction.</h1>

                    <p className="login-subtitle">
                        Sign in to access your dashboard.
                    </p>
                </div>

                {/* FORM */}

                <div className="login-form">
                    {/* Email */}

                    <div className="login-field">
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

                    <div className="login-field">
                        <div className="login-field-header">
                            <label htmlFor="password">
                                Password
                            </label>

                            <a
                                href="#"
                                className="login-forgot"
                                onClick={(e) =>
                                    e.preventDefault()
                                }
                            >
                                Forgot?
                            </a>
                        </div>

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

                    {/* Submit */}

                    <button
                        className="login-button"
                        type="submit"
                        disabled={isLoading}
                    >
                        <span>
                            {isLoading ? "SIGNING IN..." : "SIGN IN"}
                        </span>

                        <span
                            className="login-button-arrow"
                            aria-hidden="true"
                        >
                            →
                        </span>
                    </button>
                </div>

                {/* REGISTER */}

                <div className="login-register">
                    <button
                        type="button"
                        className="login-register-link"
                        onClick={() => navigate("/signup")}
                        disabled={isLoading}
                    >
                        Create an account
                    </button>
                </div>
            </form>
        </main>
    );
}