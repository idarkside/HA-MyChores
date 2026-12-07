"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { createLoginEngine } from "@/components/login/engine";
import Logo from "@/components/Logo";
import "@/components/login/login-animations.css";
import { getJson } from "@/lib/api";

// Login page. Each visit plays one of 28 animations at random:
// an entrance, a "signing in" animation that runs alongside the real request, then a
// success or wrong-password ending. People who turn off animations on their phone
// get quick fades instead.
export default function Home() {
  const { user, login, register } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [household, setHousehold] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [animDone, setAnimDone] = useState(false);

  const refs = {
    frame: useRef<HTMLDivElement>(null), sky: useRef<HTMLDivElement>(null), loginScreen: useRef<HTMLDivElement>(null),
    login: useRef<HTMLDivElement>(null), brand: useRef<HTMLDivElement>(null), logo: useRef<HTMLDivElement>(null),
    card: useRef<HTMLFormElement>(null), formArea: useRef<HTMLDivElement>(null), altArea: useRef<HTMLDivElement>(null),
    u: useRef<HTMLDivElement>(null), pw: useRef<HTMLDivElement>(null), btn: useRef<HTMLButtonElement>(null),
    msg: useRef<HTMLDivElement>(null), reg: useRef<HTMLDivElement>(null), dash: useRef<HTMLDivElement>(null),
    dashBody: useRef<HTMLDivElement>(null), fx: useRef<HTMLDivElement>(null),
  };
  const engine = useRef<ReturnType<typeof createLoginEngine> | null>(null);
  const loggingIn = useRef(false);
  const attempts = useRef(0);
  const nameRef = useRef("");
  const pwInput = useRef<HTMLInputElement>(null);
  const failText = useRef("That username or password isn't right. Try again.");

  useEffect(() => { if (user?.name) nameRef.current = user.name; }, [user?.name]);

  // Already signed in (session restored), or the success animation has finished: go in.
  useEffect(() => {
    if (!user) return;
    if (loggingIn.current && !animDone) return;
    router.push(user.is_admin ? "/admin" : "/dashboard");
  }, [user, animDone, router]);

  useEffect(() => {
    getJson("/api/system/public", { registration: false, setup: false, household: null as string | null }).then(d => {
      // First run: no parent account yet.
      if (d.setup) return router.replace("/setup");
      setRegistrationOpen(!!d.registration);
      setHousehold(d.household || null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build the engine and play this visit's entrance.
  useEffect(() => {
    const els = Object.fromEntries(Object.entries(refs).map(([k, r]) => [k, r.current]));
    const e = createLoginEngine(els, {
      name: () => nameRef.current || (username ? username[0].toUpperCase() + username.slice(1) : "friend"),
      failMessage: () => failText.current,
      clearPassword: () => { setPassword(""); setTimeout(() => pwInput.current?.focus(), 0); },
    });
    engine.current = e;
    e.choose();
    e.reset();
    e.enter();
    return () => e.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = engine.current;
    if (busy || !username || !password || !e) return;

    if (isRegistering) {
      setBusy(true);
      const problem = await register(username, password);
      if (problem) failText.current = problem;
      else {
        setIsRegistering(false);
        failText.current = "Account created. You can log in now.";
      }
      if (refs.msg.current) { refs.msg.current.textContent = failText.current; refs.msg.current.classList.add("show"); }
      failText.current = "That username or password isn't right. Try again.";
      setBusy(false);
      return;
    }

    setBusy(true);
    loggingIn.current = true;
    nameRef.current = "";
    if (attempts.current++ > 0) { e.reset(); await e.enter(); }

    const request = login(username, password).catch(() => "Couldn't log in right now.");
    const [result] = await Promise.all([request, e.load()]);

    if (result === true) {
      await e.success();
      setAnimDone(true);
    } else {
      loggingIn.current = false;
      failText.current = result;
      await e.fail();
      // Some animations write their own line; a lockout or outage must still say so.
      if (!/isn't right/.test(result) && refs.msg.current) refs.msg.current.textContent = result;
      setBusy(false);
      pwInput.current?.focus();
      pwInput.current?.select();
    }
  }

  const label = isRegistering ? "Create account" : "Log in";

  return (
    <div className="lx">
      <div className="frame" ref={refs.frame}>
        <div className="sky hidden" ref={refs.sky} />
        <div className="screen" ref={refs.loginScreen}>
          <div className="login" ref={refs.login}>
            <div className="brand" ref={refs.brand}>
              <div className="logo" ref={refs.logo}>
                <Logo size={64} className="mc-logo" title="MyChores" />
                <svg className="tickmark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="tick" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </div>
              <h1>MyChores</h1>
              <p>{isRegistering ? "Create your account" : household ? `${household}: log in to see today's chores` : "Log in to see today's chores"}</p>
            </div>
            <form className="card" ref={refs.card} onSubmit={handleSubmit} noValidate>
              <div ref={refs.formArea}>
                <label className="field" htmlFor="username">Username
                  <div className="input" ref={refs.u}>
                    <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                      placeholder="Enter your username" value={username} onChange={e => setUsername(e.target.value)} />
                  </div>
                </label>
                <label className="field" htmlFor="password">Password
                  <div className="input" ref={refs.pw}>
                    <input id="password" name="password" type="password" ref={pwInput} autoComplete={isRegistering ? "new-password" : "current-password"}
                      placeholder="Enter your password" value={password}
                      onChange={e => { setPassword(e.target.value); refs.pw.current?.classList.remove("bad"); refs.msg.current?.classList.remove("show"); }} />
                  </div>
                </label>
                <button key={label} className="btn" type="submit" ref={refs.btn} data-label={label} disabled={!username || !password || busy}>{label}</button>
                <div className="msg" ref={refs.msg} role="alert" aria-live="polite" />
              </div>
              <div className="hidden" ref={refs.altArea} aria-live="polite" />
            </form>
            <div className="reg" ref={refs.reg}>
              {registrationOpen && (isRegistering
                ? <>Already have an account? <button type="button" onClick={() => setIsRegistering(false)}>Log in</button></>
                : <>New here? <button type="button" onClick={() => setIsRegistering(true)}>Register</button></>)}
            </div>
          </div>
        </div>
        {/* covers the screen at the end of a successful login while the next page loads */}
        <div className="screen dash hidden" ref={refs.dash}><div className="landing" ref={refs.dashBody} /></div>
        <div className="fx" ref={refs.fx} aria-hidden="true" />
      </div>
    </div>
  );
}
