import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase, useFirebase } from "../context/firebase";
import UserType from "../components/UserType";
import SignIn from "../components/SignIn";
import SignUp from "../components/SignUp";
import ProfileSetup from "../components/ProfileSetup";
import LawyerProfileSetup from "../components/LawyerProfileSetup";
import Particles from "../components/Particle";

export default function Auth() {
  const location = useLocation();
  const navigate = useNavigate();
  const destination = location.state?.from || "/";
  const { currentUser, signInWithGoogle, signupEmail, signinEmail, signInAsGuest } = useFirebase();
  const [step, setStep] = useState(location.search === "?login" ? "signin" : "choose");
  const [role, setRole] = useState("user");
  const [error, setError] = useState("");
  const [providers, setProviders] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(import.meta.env.VITE_SUPABASE_URL + "/auth/v1/settings", {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
      signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      setProviders(data.external || {});
    }).catch(() => {
      if (!controller.signal.aborted) setError("The sign-in service is unavailable. Please try again later.");
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!currentUser || currentUser.is_anonymous) return;
    let active = true;
    supabase.from("profiles").select("user_type,profile_completed,name")
      .eq("id", currentUser.id).maybeSingle().then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setError("Signed in, but your profile could not be loaded. Please refresh.");
          return;
        }
        const type = data?.user_type || currentUser.user_metadata?.user_type || sessionStorage.getItem("signupRole");
        sessionStorage.removeItem("signupRole");
        if (data?.profile_completed || data?.name) navigate(destination, { replace: true });
        else {
          setRole(type === "lawyer" ? "lawyer" : "user");
          setStep("profile");
        }
      });
    return () => { active = false; };
  }, [currentUser, destination, navigate]);

  function show(next) { setStep(next); setError(""); }
  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (err) { setError(err.message || "Could not sign in. Please try again."); }
    finally { setBusy(false); }
  }
  const google = providers.google ? () => run(async () => {
    if (step === "signup") sessionStorage.setItem("signupRole", role);
    else sessionStorage.removeItem("signupRole");
    await signInWithGoogle();
  }) : undefined;
  const guest = providers.anonymous ? () => run(async () => {
    await signInAsGuest();
    navigate(destination, { replace: true });
  }) : undefined;
  const signUp = (email, password) => run(async () => {
    if (password.length < 8) throw new Error("Use at least eight characters for your password.");
    const { session } = await signupEmail(email.trim(), password, role);
    if (!session) show("confirm");
  });

  if (currentUser && step === "profile") {
    const Setup = role === "lawyer" ? LawyerProfileSetup : ProfileSetup;
    return <Setup user={currentUser} onComplete={() => navigate(destination, { replace: true })} />;
  }
  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-slate-50">
      <div className="absolute inset-0 z-0">
        <Particles particleColors={["#14b8a6", "#0d9488", "#0f766e", "#115e59", "#134e4a"]} particleCount={250} />
      </div>
      <fieldset disabled={busy} className="relative z-10 w-full min-w-0">
        {step === "choose" && <>
          {error && <p role="alert" className="text-center text-red-700 pt-5">{error}</p>}
          <UserType onUserTypeSelected={type => { setRole(type); show("signup"); }}
            onSignInClick={() => show("signin")} onGuestLogin={guest} />
        </>}
        {step === "signin" && <SignIn onGoogleLogin={google} onEmailSignIn={(email, password) => run(() => signinEmail(email.trim(), password))}
          onGuestLogin={guest} error={error} onSignUpClick={() => show("choose")} />}
        {step === "signup" && <SignUp userType={role} onGoogleLogin={google} onEmailSignUp={signUp}
          error={error} onSignInClick={() => show("signin")} />}
        {step === "confirm" && <div className="mx-auto max-w-md bg-white p-8 shadow rounded-xl">
          <h1 className="font-bold text-xl">Check your email</h1>
          <p className="my-3">Follow the confirmation link in your email, then return to sign in.</p>
          <button className="text-teal-700 underline" onClick={() => show("signin")}>Sign in</button>
        </div>}
      </fieldset>
    </div>
  );
}
