"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import "./Login.css";

export default function Login() {
  const router = useRouter();
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });

  // Redirect if already logged in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) router.push("/en/dashboard");
    });
    return () => unsubscribe();
  }, [router]);

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.email || !form.password)
      return alert("Please fill in all required fields");

    try {
      setLoading(true);
      if (isSignup) {
        if (!form.name.trim()) return alert("Please enter your name");
        if (form.password !== form.confirm)
          return alert("Passwords do not match");

        // 🔹 Firebase Signup
        const userCred = await createUserWithEmailAndPassword(
          auth,
          form.email,
          form.password
        );
        await updateProfile(userCred.user, { displayName: form.name });

        alert("Signup successful!");
        router.push("/en/dashboard");
      } else {
        // 🔹 Firebase Login
        await signInWithEmailAndPassword(auth, form.email, form.password);
        alert("Login successful!");
        router.push("/en/dashboard");
      }
    } catch (error: unknown) {
      console.error(error);
      alert((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-root">
      <div className="login-left">
        <div className="login-form-wrap">
          <h2 className="welcome">{isSignup ? "Create account" : "Welcome back"}</h2>

          <form onSubmit={onSubmit}>
            {isSignup && (
              <>
                <label className="lbl">Name</label>
                <input
                  className="input"
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  placeholder="Your name"
                />
              </>
            )}

            <label className="lbl">Email</label>
            <input
              className="input"
              name="email"
              type="email"
              value={form.email}
              onChange={onChange}
              placeholder="name@example.com"
            />

            <label className="lbl">Password</label>
            <input
              className="input"
              name="password"
              type="password"
              value={form.password}
              onChange={onChange}
              placeholder="••••••••"
            />

            {isSignup && (
              <>
                <label className="lbl">Confirm password</label>
                <input
                  className="input"
                  name="confirm"
                  type="password"
                  value={form.confirm}
                  onChange={onChange}
                  placeholder="••••••••"
                />
              </>
            )}

            {!isSignup && (
              <div className="row small">
                <label className="remember">
                  <input type="checkbox" />
                  <span>Remember me</span>
                </label>
              </div>
            )}

            <button className="btn-primary" type="submit" disabled={loading}>
              {loading
                ? "Processing..."
                : isSignup
                ? "Sign up"
                : "Sign in"}
            </button>
          </form>

          <div className="switch-row">
            <span>
              {isSignup ? "Already have an account?" : "Don't have an account?"}
            </span>
            <button
              className="link-btn"
              onClick={() => setIsSignup(!isSignup)}
              type="button"
            >
              {isSignup ? "Sign in" : "Sign up"}
            </button>
          </div>
        </div>
      </div>

      <div className="login-right">
        <div className="promo">
          <h1 className="brand">ticktock</h1>
          <p className="desc">
            Introducing ticktock, our cutting-edge timesheet web application designed to
            revolutionize how you manage employee work hours. With ticktock, you can
            effortlessly track and monitor employee attendance and productivity from
            anywhere, anytime, using any internet-connected device.
          </p>
        </div>
      </div>
    </div>
  );
}
