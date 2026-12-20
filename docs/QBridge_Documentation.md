# QBridge — Project Documentation

---

## 1. Cover Page

| Field | Details |
| :--- | :--- |
| **Project Title** | **QBridge** — Interactive Quantum Algorithm Learning & Circuit Debugging Platform |
| **Team Name** | Quantum quick |
| **Team ID** | `HWA26-WLM7` |
| **Submission Deliverable** | `HWA26-WLM7_docs.pdf` (Editable Source: `docs/QBridge_Documentation.md`) |

### Team Members

| Name | Role |
| :--- | :--- |
| **DIVYA VISESHITHA** | Backend |
| **MANOJ** | Frontend |
| **PRASANNA** | UI Designer |
| **SANTHI** | Quantum Engineer |

---

## 2. Abstract

Most quantum computing tools built for learners either focus on static textbook diagrams or run circuits as a black box that outputs only final measurement histograms. When a beginner writes a quantum circuit that produces wrong results, standard simulators rarely show *which* gate or *which* qubit caused the error—especially when probabilities look identical on paper and only relative phase or entanglement purity is wrong.

**QBridge** bridges the gap between quantum intuition and OpenQASM 3 / Qiskit-style code. It runs an exact complex statevector simulator inside a browser Web Worker (supporting up to 12 qubits), steps through circuits slice by slice, renders amplitude bars, phase angles, phase wheels, and shrinking 3D Bloch spheres, and compares a learner's state against authored reference trajectories to classify common bug classes. Instead of handing out fixed code, a constrained Socratic AI Tutor—with voice playback, microphone input, and 6-language support—guides learners with progressive hints while Supabase Auth, PostgreSQL, and Row-Level Security (RLS) protect accounts and learning records.

---

## 3. Introduction

Classical computers store information in bits (`0` or `1`). Every logic gate transforms definite binary values deterministically. Quantum computing uses **quantum bits (qubits)**, which follow the rules of linear algebra over complex vector spaces:

1. **Superposition:** A single qubit can exist in a linear combination $\alpha|0\rangle + \beta|1\rangle$, where $\alpha$ and $\beta$ are complex numbers satisfying $|\alpha|^2 + |\beta|^2 = 1$. Measurement collapses the state to `0` with probability $|\alpha|^2$ and `1` with probability $|\beta|^2$.
2. **Relative Phase & Interference:** Because $\alpha$ and $\beta$ carry phase angles (not just magnitudes), two states such as $|+\rangle = \frac{|0\rangle + |1\rangle}{\sqrt{2}}$ and $|-\rangle = \frac{|0\rangle - |1\rangle}{\sqrt{2}}$ have identical 50%/50% measurement outcomes, yet behave oppositely when passed into another Hadamard gate or phase kickback oracle.
3. **Entanglement:** Two or more qubits can become non-separable (for example, the Bell state $\frac{|00\rangle + |11\rangle}{\sqrt{2}}$). Measuring one qubit immediately correlates with the other, and looking at either qubit on its own leaves a mixed state whose Bloch vector shrinks toward the center of the Bloch sphere.

Understanding how gates reshape amplitudes and phase angles—step by step—is the core mental model required to write working quantum algorithms such as Deutsch-Jozsa, Grover's Search, Quantum Fourier Transform (QFT), and Quantum Teleportation.

---

## 4. Problem Statement

Learners transitioning from introductory quantum theory to writing code in Qiskit or OpenQASM repeatedly hit five practical roadblocks:

1. **Invisible Phase Bugs:** Standard shot simulators report final basis probabilities (`|00⟩: 50%, |11⟩: 50%`). A missing `Z` or `P` gate flips $| \Phi^- \rangle$ to $| \Phi^+ \rangle$ while keeping measurement histograms identical, leaving beginners confused about why downstream interference fails.
2. **Bit-Order (Endianness) Confusion:** OpenQASM 3 and Qiskit represent basis strings in little-endian order (`q[0]` on the right). Reversed wire order or missing final `SWAP` gates in QFT produces mirrored states that look correct in isolation.
3. **Uncomputed Ancillas:** Forgetting to prepare an ancilla in $|-\rangle$ or uncompute helper wires leaves query qubits entangled with the ancilla, destroying interference without an obvious syntax error.
4. **Disconnected Code & State:** Learners edit OpenQASM/Python scripts in one window and look at static textbook Bloch spheres elsewhere, without seeing how each slice changes complex amplitudes.
5. **Answer-Spoiling Tutors:** Generic LLM chat assistants paste the entire corrected circuit immediately when asked for help, short-circuiting the debugging process rather than building intuition.

---

## 5. Proposed Solution

QBridge replaces trial-and-error circuit debugging with a transparent, guided workflow:

- **Single OpenQASM 3 Source of Truth:** Learners can either edit gates visually on an interactive circuit grid (drag-and-drop or full keyboard navigation) or edit OpenQASM 3 directly in a Monaco editor; both views stay synchronized in real time and generate read-only Qiskit Python code.
- **Slice-by-Slice State Inspection:** A pure TypeScript Web Worker simulator snapshots the full statevector and per-qubit reduced Bloch vectors at every circuit slice. Phase and entanglement are never encoded by color alone—every bar carries numeric angle badges, SVG phase wheels, diagonal/dot patterns, and purity indicators (`|r|`).
- **Predict-then-Observe Mode:** For circuits up to 3 qubits, learners can enter expected outcome probabilities before uncovering a slice, then compare their prediction against actual simulator output.
- **Deterministic Trajectory Diagnosis:** Instead of guessing what went wrong, QBridge compares each slice against a verified reference trajectory and pinpoints the exact first diverging slice, affected qubits, and bug class.
- **Non-Spoiling Socratic AI Tutor & Voice Guide:** Powered by deterministic diagnosis context, the tutor answers questions in 6 languages (English, Telugu, Hindi, Tamil, Spanish, and French), reads explanations aloud using Web Speech voices, accepts microphone voice input, and unlocks a 3-level hint ladder without ever printing the corrected gate sequence.

---

## 6. Objectives

1. Build a browser-native complex statevector simulator in a Web Worker supporting up to 12 qubits (`4,096` basis amplitudes per slice), partial-trace Bloch vectors, and entanglement purity metrics.
2. Implement a clean OpenQASM 3 subset intermediate representation (`qubit`/`bit`, `h`, `x`, `y`, `z`, `s`, `t`, `rx`, `ry`, `rz`, `p`, `cx`, `cz`, `swap`, `ccx`, `measure`, `barrier`) with two-way canvas synchronization and read-only Qiskit code generation.
3. Deliver authored interactive labs (Bell State, Deutsch-Jozsa, Grover's 2-Qubit Search, QFT 3-Qubit, Quantum Teleportation) paired with realistic **Broken** variants and deterministic bug classification across five bug classes.
4. Guide learners through Socratic reasoning via a 3-level hint ladder, Break-the-Algorithm debugging challenges, and a multilingual voice-enabled AI learning guide.
5. Secure learner accounts, saved circuits, course enrollments, lesson completion, and simulation run history with Supabase Auth (email confirmation, PKCE, 6-digit recovery OTP, TOTP 2FA) and strict PostgreSQL Row-Level Security (RLS).
6. Ensure accessibility and responsiveness across desktop (`1440px`), tablet (`768px`), and mobile (`390px`), including full keyboard circuit editing and `prefers-reduced-motion` support.

---

## 7. System Architecture

QBridge separates local quantum simulation, frontend presentation, authentication/security controls, and database persistence into clear layers:

```text
+-----------------------------------------------------------------------------+
|                        CLIENT SPA (React + TypeScript + Vite)               |
|                                                                             |
|  [UI Pages]  Home / Courses / Lesson / Lab / Challenges / Progress / Auth   |
|       |                        |                                |           |
|       v                        v                                v           |
|  [OpenQASM 3 IR] <---> [Circuit Canvas]                 [AI Guide / Tutor]  |
|  Parser & Qiskit Gen   (Drag + Keyboard)                (6 Langs + Voice)   |
|       |                                                         ^           |
|       v                                                         |           |
|  [Web Worker Simulator] ---> [Slice Snapshots] ---> [Deterministic Diagnosis]
|  (Float64Array up to 12q)    Amps, Phase, Bloch     (5 Bug Classes + Hints) |
+------------------------------------+----------------------------------------+
                                     |
                      Verified JWT (PKCE + AAL2 MFA)
                                     v
+-----------------------------------------------------------------------------+
|                       SUPABASE PLATFORM (Backend & DB)                      |
|                                                                             |
|  [Supabase Auth]                                                            |
|  - Email/Password Sign-Up & Confirmation Link                               |
|  - 6-Digit Email Recovery OTP (Short 10-Min Expiry, Single-Use)             |
|  - TOTP Two-Factor Authentication (MFA: AAL1 -> AAL2)                       |
|                                                                             |
|  [PostgreSQL + Row-Level Security (RLS)]                                    |
|  - profiles, enrollments, lesson_progress, simulation_runs                  |
|  - projects, achievements, notifications                                    |
|  - Enforced via: to authenticated + (select auth.uid()) = user_id / id      |
+-----------------------------------------------------------------------------+
```

### Architecture Highlights
- **Off-Thread Simulation:** Running gate matrix evolution and partial traces in a dedicated Web Worker keeps UI controls responsive even on multi-qubit circuits.
- **Defense-in-Depth Data Access:** Every client data request calls `requireOwnedUserId()`, verifying the session via `supabase.auth.getUser()`, checking `email_confirmed_at`, enforcing `aal2` when 2FA is active, validating UUID formats before updates/deletes, and backing every operation with PostgreSQL RLS policies where `anon` privileges are completely revoked.
- **Boundary-Ready External Integrations:** Live server endpoints (`/api/tutor` and `/api/grade`) are isolated behind typed service interfaces (`TutorService`, `GradingService`) forwarding Bearer JWTs so LLM or Qiskit grader keys never touch browser code.

---

## 8. Technologies Used

| Category | Technology / Package | Purpose in QBridge |
| :--- | :--- | :--- |
| **UI Framework** | React (`^19.3.1`), TypeScript (`^5.8.3`), Vite (`^6.0.0` plugin / Vite 8) | Component UI, strict static typing, route/asset code-splitting |
| **Routing & Motion** | `react-router` (`^7.5.0`), `framer-motion` (`^12.15.0`) | Client routing, protected route guards, reduced-motion-aware transitions |
| **Styling & Icons** | `tailwindcss` (`^3.4.17`), `lucide-react` (`^1.94.0`) | Responsive dark design system (`#000000` / `#09090B` / `#1A1B22`), accessible icons |
| **Code & 3D Views** | `@monaco-editor/react` (`^4.7.0`), `three` (`^0.175.0`), `@react-three/fiber`, `@react-three/drei` | OpenQASM 3 editor and interactive 3D Bloch spheres with 2D SVG fallback |
| **Analytics Charts** | `recharts` (`^3.11.3`) | Concept mastery radar and bar charts on the Progress dashboard |
| **Backend & Auth** | `@supabase/supabase-js` (`^2.120.1`), PostgreSQL, RLS | User auth, email confirmation, recovery OTP, TOTP MFA, persisted user data |
| **Browser APIs** | Web Workers, Web Crypto (`crypto.getRandomValues`, SHA-256), Web Speech API | Off-thread statevector math, CSPRNG/replay protection, TTS & voice input |
| **Testing & Security** | `vitest` (`^5.1.2`), `jsdom`, `eslint`, GitHub Actions + Dependabot | Unit/auth/engine regression tests, static linting, `npm audit` CI scanning |

---

## 9. Modules

### 9.1 Home & Interactive Preview (`/`)
- Split hero with a live engine-driven circuit stepping through gates (`RY`, `S`, `H`, `CX`) alongside real-time basis amplitude bars and a rotating 3D Bloch sphere.
- Three core curriculum preview cards, an interactive Grover's 2-Qubit Lab Preview with a read-only Monaco OpenQASM 3 pane and live **Step** button, and the inline **Free Voice & Multilingual AI Agent**.

### 9.2 Courses & Lesson View (`/courses`, `/courses/:courseId`, `/courses/:courseId/lessons/:lessonId`)
- Search, difficulty filtering (`Beginner`, `Intermediate`, `Advanced`), topic chips (`Superposition`, `Entanglement`, `Phase`, `Interference`, `Measurement`, `Oracles`), and sorting.
- Three structured modules (9 total lessons): *Superposition & Entanglement*, *Deutsch-Jozsa & Phase Kickback*, and *Grover's Search*.
- Each lesson includes conceptual explanations, key takeaways, curated resources, user-scoped local draft notes, completion syncing to PostgreSQL (for signed-in users), and an embedded **Interactive Mini Circuit Widget** backed by the live simulator.

### 9.3 Quantum Lab (`/lab`)
- **Library Sidebar:** Quick switching across 5 authored labs (Bell State, Deutsch-Jozsa, Grover 2q, QFT 3q, Teleportation), each with a Reference and Broken variant, plus blank scratchpads and a `>12 qubits` guard demonstration.
- **Circuit Canvas:** 15-gate palette (`H`, `X`, `Y`, `Z`, `S`, `T`, `RX`, `RY`, `RZ`, `P`, `CX`, `CZ`, `SWAP`, `CCX`, `measure`), drag-and-drop plus full keyboard grid navigation (`Arrows`, `Enter`, `Delete`, `Esc`), slice timeline scrubber (`Play`, `Pause`, `Step Back`, `Step Forward`, `Reset`), and **Predict-then-Observe**.
- **State Inspector:** Four synchronized inspection views—*Amplitudes* (complex values, phase angles, accessibility patterns), *Phase Wheels* (2D phasor plots), *Bloch Spheres* (3D WebGL with shrinking purity shell when entangled), and *Probabilities*.
- **Bottom Workspace:** Two-way synced OpenQASM 3 Monaco/plain-text editor with inline parse diagnostics, read-only generated Qiskit Python code, *AI Tutor & Diagnosis*, and *Trace Log*.

### 9.4 Simulator Engine & OpenQASM 3 IR (`src/engine/`, `src/ir/`)
- Pure TypeScript complex arithmetic and unitary gate application over `Float64Array` statevectors up to 12 qubits.
- Partial-trace density matrix solver computing single-qubit Bloch coordinates `(x, y, z)`, purity vector length `|r|`, and entanglement detection per slice.
- Deterministic OpenQASM 3 subset parser, slice scheduler (`assignSlices`), serializer, and Qiskit `QuantumCircuit` code generator.

### 9.5 Diagnosis Engine & Voice Multilingual AI Tutor (`src/diagnosis/`, `src/components/agent/`)
- **5 Deterministic Bug Classes:**
  1. `wrong_or_missing_phase` — matching probabilities, diverging relative phase
  2. `endianness_mismatch` — reversed/bit-swapped amplitudes
  3. `ancilla_not_uncomputed` — leftover entanglement reducing purity (`|r| < 1`)
  4. `wrong_rotation_angle` — matching support with skewed amplitude/Bloch angles
  5. `missing_diffusion_step` — oracle phase mark without amplitude amplification
- **3-Level Socratic Hint Ladder:** Guiding Question -> Slice & Qubit Pointer -> Concept Review Link (never prints corrected gates).
- **Voice & Multilingual Guide:** Built-in `AI Guide · Voice` drawer, Home section, and Lab tutor supporting **English, Telugu, Hindi, Tamil, Spanish, and French**, automatic natural/neural Web Speech voice selection, quantum notation speech formatting (`|00⟩` -> `"state 0 0"`, `q[0]` -> `"qubit 0"`), and browser microphone input.

### 9.6 Challenges, Progress, Auth & Account Settings
- **Break-the-Algorithm (`/challenges`, `/challenges/:challengeId`):** Filterable debugging challenges with an in-browser OpenQASM 3 verifier, fidelity scoring, attempt history, and a *Create Challenge* workflow.
- **Progress (`/progress`) & Profile (`/profile`):** Live Supabase-synced KPIs, Recharts Concept Mastery radar & bar charts, enrolled courses, saved projects, and earned achievements.
- **Authentication & Security (`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/settings`):** Strong 12+ character password rules, email verification enforcement, 6-digit recovery OTP with 10-minute expiry and single-use replay guard, 5-attempt sign-in/OTP lockouts, TOTP 2FA enrollment/verification, and Web Crypto CSPRNG identifiers.

---

## 10. Implementation

| Area | Currently Implemented (Verified in Codebase) | Planned / Integration Boundary |
| :--- | :--- | :--- |
| **Quantum Engine & IR** | TypeScript Web Worker simulator (up to 12 qubits), OpenQASM 3 subset parser/serializer, Qiskit Python generator, 5 authored labs + broken variants | Rust/WASM drop-in behind `SimulatorEngine` interface for >12 qubits; noise & gate-error channels |
| **Diagnosis & AI Tutor** | Deterministic slice-by-slice trajectory comparator, 5 bug classifiers, 3-level hint ladder, offline multilingual + Web Speech voice tutor | Server-side LLM endpoint (`/api/tutor`) for open-ended conversation beyond authored curriculum |
| **Circuit Grading** | Deterministic local verification on Lab and Challenges; QPY binary payload rejection guard (`qpyGuard.ts`) | Remote sandboxed Qiskit execution service (`/api/grade`) |
| **Auth, 2FA & Database** | Supabase Auth (PKCE, Email confirmation, 6-digit recovery OTP, TOTP 2FA), 7 PostgreSQL tables, RLS policies, client IDOR & CSPRNG guards | Production Custom SMTP provider, Cloudflare Turnstile CAPTCHA, and Leaked Password Protection enabled in Supabase Dashboard |
| **UI & Testing** | All 15 routes, responsive layout (`1440px`/`768px`/`390px`), lazy code-splitting, 57 passing Vitest tests, `npm audit` CI workflow | Optional lazy hydration of Home 3D Bloch & Monaco on scroll; coordinated `eslint@^10` + `jsdom@^31` dev upgrade |

---

## 11. Screenshots

The screenshots below were captured from the live QBridge web application running locally during QA verification (`1440×900` desktop and `390×844` mobile).

### 11.1 Home Page — Hero & Live Statevector Engine
![QBridge Home Page with Live Statevector Engine and 3D Bloch Sphere](./screenshots/01_home_hero.png)

### 11.2 Interactive Lesson View & Key Takeaways (Mobile)
![QBridge Lesson 1.1 Hadamard Superposition on the Bloch Sphere with completion tracking](./screenshots/06_lesson_mobile.png)

### 11.3 Quantum Lab — Deterministic Diagnosis, AI Tutor & 3-Level Hint Ladder
![QBridge Quantum Lab catching wrong_or_missing_phase with Socratic AI Tutor and Level 1 Hint](./screenshots/03_lab_diagnosis_tutor.png)

### 11.4 Quantum Lab — Verified Reference Trajectory & Voice Tutor Controls
![QBridge Quantum Lab verifying matching trajectory with 100 percent fidelity and voice controls](./screenshots/02_lab_verified_tutor.png)

### 11.5 State Inspector — Entangled Bloch Spheres Shrinking Inside Purity Shell (Mobile)
![QBridge Mobile State Inspector showing entangled qubits with purity 0.50 and shrunk Bloch vectors](./screenshots/04_lab_bloch_entangled.png)

### 11.6 Account Recovery — 6-Digit Email OTP & Strong Password Policy
![QBridge Reset Password screen requiring 6-digit Email OTP verification and 12+ character password rules](./screenshots/05_reset_password_otp.png)

---

## 12. Future Scope

1. **Real Quantum Hardware Access:** Connect QBridge's OpenQASM 3 IR to cloud QPU backends (such as IBM Quantum Runtime or AWS Braket) with job queue status and hardware vs. ideal simulator comparison.
2. **Noise & Decoherence Simulation:** Model realistic gate infidelity, $T_1$/$T_2$ relaxation, and readout errors so learners observe why shallow circuit depth matters on NISQ hardware.
3. **Server-Side AI Tutor & Qiskit Grader:** Deploy the `/api/tutor` and `/api/grade` endpoints with server-managed LLM keys, strict no-spoiler system prompts, and isolated container execution.
4. **Instructor & Cohort Tooling:** Expand the Classroom tier with custom assignment sharing, cohort-level bug-class analytics (highlighting where students struggle most), and automated grading exports.
5. **Rust / WebAssembly Engine Upgrade:** Swap the TypeScript `SimulatorEngine` implementation with a compiled WebAssembly backend to simulate larger circuits faster while keeping the exact same interface.

---

## 13. Conclusion

QBridge addresses a genuine gap in quantum computing education: turning invisible complex amplitude, phase, and entanglement bugs into concrete, inspectable events at every circuit slice. By combining a real Web Worker statevector engine, two-way OpenQASM 3 and visual circuit editing, deterministic bug diagnosis, a voice-capable multilingual Socratic tutor, and hardened Supabase authentication with PostgreSQL Row-Level Security, Team **Quantum quick** (`HWA26-WLM7`) built a responsive, accessible, and security-verified learning platform ready for live learners and future QPU expansion.

---

## 14. Team Details

- **Team Name:** Quantum quick
- **Team ID:** `HWA26-WLM7`

| Sl. No. | Team Member Name | Role | Key Responsibilities |
| :---: | :--- | :--- | :--- |
| **1** | **DIVYA VISESHITHA** | Backend | Supabase Auth integration, PostgreSQL schema migrations, Row-Level Security (RLS) policies, IDOR protection, OTP/2FA verification logic, and data services |
| **2** | **MANOJ** | Frontend | React + TypeScript application architecture, routing, Lab & Course interactive workflows, Monaco OpenQASM integration, accessibility, and build/test verification |
| **3** | **PRASANNA** | UI Designer | Dark developer design system (`#000000` / `#09090B` / `#1A1B22`), responsive desktop/tablet/mobile layouts, typography, accessible phase patterns, and component polish |
| **4** | **SANTHI** | Quantum Engineer | Statevector simulator math (`src/engine/`), partial-trace Bloch sphere & purity calculations, OpenQASM 3 IR & Qiskit code generator, authored labs, and 5-class trajectory diagnosis |
