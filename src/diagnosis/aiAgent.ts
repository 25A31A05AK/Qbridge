import { getCompiledReferenceLab, LAB_DEFINITIONS } from '../data/labs';
import { extractAmplitudes, simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { type AgentLanguageCode } from '../lib/voiceAgent';
import { TOPIC_RESPONSES, type TopicKey } from './agentTranslations';
import { diagnoseCircuit } from './classifier';
import { buildHintLadder } from './tutor';

export interface AgentActionLink {
  label: string;
  to: string;
}

export interface AgentContext {
  pathname: string;
  language?: AgentLanguageCode;
}

export interface AgentResponse {
  badge: string;
  answer: string;
  steps: string[];
  followUp?: string;
  actions: AgentActionLink[];
}

function looksLikeQasm(input: string): boolean {
  return (
    /OPENQASM/i.test(input) ||
    /\bqubit\s*(\[\d+\])?/i.test(input) ||
    /\b(h|x|y|z|s|t|rx|ry|rz|p|cx|cz|swap|ccx)\s+(q|reg|[a-zA-Z_]\w*)\[/i.test(input) ||
    (input.includes(';') && /\b(qreg|creg|for|if|measure|barrier)\b/i.test(input))
  );
}

function extractQasmCandidate(input: string): string {
  const fenced = input.match(/```(?:qasm|openqasm)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();

  const lines = input.split('\n');
  const startIdx = lines.findIndex((l) =>
    /OPENQASM|include|qubit|bit|qreg|creg|\b(h|x|y|z|s|t|rx|ry|rz|p|cx|cz|swap|ccx|measure|barrier|for|if)\b/i.test(
      l,
    ),
  );
  if (startIdx >= 0) {
    return lines.slice(startIdx).join('\n').trim();
  }
  return input.trim();
}

function inferCourseActions(pathname: string): AgentActionLink[] {
  if (pathname.startsWith('/courses/superposition-entanglement')) {
    return [
      { label: 'Debug Bell Lab', to: '/lab?lab=bell-state&variant=broken' },
      { label: 'All Courses', to: '/courses' },
    ];
  }
  if (pathname.startsWith('/courses/deutsch-jozsa-kickback')) {
    return [
      { label: 'Debug Deutsch-Jozsa Lab', to: '/lab?lab=deutsch-jozsa&variant=broken' },
      { label: 'All Courses', to: '/courses' },
    ];
  }
  if (pathname.startsWith('/courses/grovers-search')) {
    return [
      { label: 'Debug Grover Lab', to: '/lab?lab=grover-2q&variant=broken' },
      { label: 'All Courses', to: '/courses' },
    ];
  }
  return [
    { label: 'Open Quantum Lab', to: '/lab' },
    { label: 'Browse Courses', to: '/courses' },
  ];
}

function localizeTopic(
  lang: AgentLanguageCode,
  topic: TopicKey,
  english: AgentResponse,
): AgentResponse {
  if (lang === 'en') return english;
  const translated = TOPIC_RESPONSES[lang][topic];
  return {
    badge: translated.badge,
    answer: translated.answer,
    steps: translated.steps,
    followUp: translated.followUp,
    actions: english.actions,
  };
}

/**
 * Free, zero-API-key, multilingual Socratic Quantum Learning Agent.
 * Inspects pasted OpenQASM 3 via the live parser + statevector engine and guides learners
 * across courses, modules, syntax issues, and algorithm bugs without spoiling full solutions.
 */
export function runFreeQuantumAgent(
  rawInput: string,
  context: AgentContext,
): AgentResponse {
  const input = rawInput.trim();
  const q = input.toLowerCase();
  const lang: AgentLanguageCode = context.language ?? 'en';

  // Guardrail: never leak full corrected solution circuits
  if (
    /give me (the )?(answer|solution|corrected code|full code|gates)|just fix it|solve it for me|సమాధానం ఇవ్వు|पूरा कोड दो|सही कोड दो/i.test(
      q,
    )
  ) {
    return localizeTopic(lang, 'guardrail', {
      badge: 'Socratic Guardrail',
      answer:
        'I will not hand over a completed circuit or gate list, because spotting the diverging slice yourself is how quantum intuition sticks.',
      steps: [
        'Paste your current OpenQASM 3 snippet here and I will run it slice-by-slice to tell you which line or qubit diverges.',
        'Or open a Broken variant in /lab and check Phase Wheels + Bloch Spheres at the first diverging slice.',
      ],
      followUp: 'Which circuit or module are you currently working on?',
      actions: [
        { label: 'Open Quantum Lab', to: '/lab' },
        { label: 'Explore Challenges', to: '/challenges' },
      ],
    });
  }

  // 1. Live OpenQASM 3 parsing & simulation if user pasted code
  if (looksLikeQasm(input)) {
    let candidate = extractQasmCandidate(input);
    if (!/\bqubit\b/i.test(candidate) && !/\bqreg\b/i.test(candidate)) {
      candidate = `OPENQASM 3.0;\nqubit[3] q;\nbit[3] c;\n${candidate}`;
    }

    const parsed = parseQasm(candidate);
    if (!parsed.ok) {
      const firstErr = parsed.errors[0];
      const tips: string[] = [];
      if (firstErr.code === 'UNSUPPORTED_CONSTRUCT') {
        tips.push(
          'QBridge uses OpenQASM 3 declarations (`qubit[2] q;`, `bit[2] c;`) rather than OpenQASM 2 (`qreg`/`creg`) or loops (`for`/`if`).',
        );
      } else if (firstErr.code === 'SYNTAX_ERROR') {
        tips.push('Check that every statement ends with a semicolon `;` and gate indices use `q[0]`.');
      } else if (firstErr.code === 'DUPLICATE_QUBIT') {
        tips.push('Multi-qubit gates like `cx` or `swap` must target two distinct qubit wires.');
      } else if (firstErr.code === 'CIRCUIT_TOO_LARGE') {
        tips.push('Browser statevector simulation supports up to 12 qubits (4,096 amplitudes).');
      }

      const prefixByLang: Record<AgentLanguageCode, string> = {
        en: `Found an OpenQASM issue on line ${firstErr.line}, column ${firstErr.column}: ${firstErr.message}`,
        te: `లైన్ ${firstErr.line}, కాలమ్ ${firstErr.column} వద్ద OpenQASM లో తప్పు కనిపించింది: ${firstErr.message}`,
        hi: `लाइन ${firstErr.line}, कॉलम ${firstErr.column} पर OpenQASM त्रुटि मिली: ${firstErr.message}`,
        ta: `வரி ${firstErr.line}, நெடுவரிசை ${firstErr.column}-இல் OpenQASM பிழை உள்ளது: ${firstErr.message}`,
        es: `Error de OpenQASM en la línea ${firstErr.line}, columna ${firstErr.column}: ${firstErr.message}`,
        fr: `Erreur OpenQASM à la ligne ${firstErr.line}, colonne ${firstErr.column} : ${firstErr.message}`,
      };

      return {
        badge: `Syntax Check · ${firstErr.code}`,
        answer: prefixByLang[lang],
        steps:
          tips.length > 0
            ? tips
            : ['Fix the flagged line and paste again, or test it directly in the Lab editor.'],
        actions: [{ label: 'Open Quantum Lab', to: '/lab' }],
      };
    }

    const sim = simulateSync(parsed.circuit);
    const finalSlice = sim.slices[sim.slices.length - 1];
    const entangled = finalSlice.bloch.filter((b) => b.isEntangled).map((b) => `q[${b.qubit}]`);
    const topAmps =
      parsed.circuit.numQubits <= 5
        ? extractAmplitudes(finalSlice.statevector, parsed.circuit.numQubits)
            .filter((a) => a.probability > 0.005)
            .slice(0, 4)
            .map((a) => `${a.ket}: ${(a.probability * 100).toFixed(0)}% (∠ ${a.phaseDeg.toFixed(0)}°)`)
            .join(' · ')
        : `${parsed.circuit.numQubits} qubits simulated across ${sim.slices.length} slices`;

    let bestDiagnosis: { labId: string; labTitle: string; bug: string; hint1: string } | null = null;
    for (const lab of LAB_DEFINITIONS) {
      if (lab.numQubits !== parsed.circuit.numQubits) continue;
      const compiled = getCompiledReferenceLab(lab.id);
      if (!compiled) continue;
      const finding = diagnoseCircuit(
        parsed.circuit,
        sim,
        compiled.referenceCircuit,
        compiled.referenceSim,
        lab.diagnosisContext,
      );
      if (finding.bugClass === 'match') {
        return {
          badge: `Verified Match · ${lab.title}`,
          answer:
            lang === 'te'
              ? `మీ సర్క్యూట్ (${sim.slices.length - 1} slices) ${lab.title} లక్ష్య స్థితితో ${(finding.finalFidelity * 100).toFixed(1)}% సరిపోలింది!`
              : lang === 'hi'
                ? `आपका सर्किट (${sim.slices.length - 1} slices) ${lab.title} से ${(finding.finalFidelity * 100).toFixed(1)}% मेल खाता है!`
                : `Your snippet compiles cleanly (${sim.slices.length - 1} slices) and matches the ${lab.title} target state at ${(finding.finalFidelity * 100).toFixed(1)}% fidelity!`,
          steps: [
            `Final state: ${topAmps}`,
            entangled.length > 0
              ? `Entangled wires: ${entangled.join(', ')}`
              : 'All qubits finish in separable pure states.',
          ],
          actions: [{ label: `Open ${lab.title} in Lab`, to: `/lab?lab=${lab.id}` }],
        };
      }
      if (!bestDiagnosis && finding.bugClass !== 'general_divergence') {
        const hints = buildHintLadder(finding, lab.diagnosisContext);
        bestDiagnosis = {
          labId: lab.id,
          labTitle: lab.title,
          bug: finding.title,
          hint1: hints[0]?.content ?? finding.summary,
        };
      }
    }

    const simHeaderByLang: Record<AgentLanguageCode, string> = {
      en: `Simulated your ${parsed.circuit.numQubits}-qubit circuit across ${sim.slices.length} slices. Final state: ${topAmps}.`,
      te: `మీ ${parsed.circuit.numQubits}-క్యూబిట్ సర్క్యూట్ ${sim.slices.length} స్లైస్‌లలో సిమ్యులేట్ చేయబడింది. చివరి స్థితి: ${topAmps}.`,
      hi: `आपका ${parsed.circuit.numQubits}-क्यूबिट सर्किट ${sim.slices.length} स्लाइस में सिमुलेट हुआ। अंतिम स्थिति: ${topAmps}।`,
      ta: `உங்கள் ${parsed.circuit.numQubits}-qubit சுற்று ${sim.slices.length} slice-களில் இயக்கப்பட்டது. இறுதி நிலை: ${topAmps}.`,
      es: `Se simuló tu circuito de ${parsed.circuit.numQubits} qubits en ${sim.slices.length} slices. Estado final: ${topAmps}.`,
      fr: `Votre circuit à ${parsed.circuit.numQubits} qubits a été simulé sur ${sim.slices.length} slices. État final : ${topAmps}.`,
    };

    return {
      badge: `Live Simulation · ${parsed.circuit.numQubits}q`,
      answer: simHeaderByLang[lang],
      steps: [
        entangled.length > 0
          ? `Entanglement detected on ${entangled.join(', ')} (Bloch vector length < 1.00).`
          : 'All qubits are separable (Bloch purity = 1.00).',
        bestDiagnosis
          ? `If you are aiming for ${bestDiagnosis.labTitle}, notice: ${bestDiagnosis.bug} — ${bestDiagnosis.hint1}`
          : 'Inspect Phase Wheels and Bloch Spheres slice-by-slice in the Lab to verify intermediate interference.',
      ],
      actions: [
        {
          label: bestDiagnosis ? `Debug in ${bestDiagnosis.labTitle}` : 'Open in Quantum Lab',
          to: bestDiagnosis ? `/lab?lab=${bestDiagnosis.labId}` : '/lab',
        },
      ],
    };
  }

  // 2. Module 1 / Superposition / Bell / Phase questions (multilingual keywords included)
  if (
    /bell|superposition|hadamard|\bh\b|phase|global|relative|\bz\b|\bs\b|\bt\b|ఫేజ్|సూపర్|फेज|सुपर|fase|superposición/i.test(
      q,
    )
  ) {
    return localizeTopic(lang, 'bell', {
      badge: 'Module 01 · Superposition & Phase',
      answer:
        'Computational-basis probabilities (|α|²) hide phase angles. Global phase rotates every state equally and changes nothing, whereas relative phase (like |00⟩ − |11⟩ vs |00⟩ + |11⟩) flips how interference cancels or reinforces on the next gate.',
      steps: [
        'In the Lab, switch to the Phase Wheels tab to see the arrow angle for each ket.',
        'In Amplitudes, look for diagonal stripes (shifted/negative phase) alongside the degree label.',
        'Practice with Module 01 (Lesson 1.1 & 1.3) and the Broken Bell State lab.',
      ],
      followUp: 'Want to test your Bell circuit in the Broken Bell lab?',
      actions: [
        { label: 'Module 01: Superposition', to: '/courses/superposition-entanglement' },
        { label: 'Debug Broken Bell', to: '/lab?lab=bell-state&variant=broken' },
      ],
    });
  }

  // 3. Module 2 / Deutsch-Jozsa / Kickback / Ancilla / Bloch shrinking
  if (
    /deutsch|jozsa|kickback|ancilla|uncomput|shrink|bloch|entangl|purity|బ్లాక్|చిన్న|सिकुड़|ब्लॉक|சுருங்|encoge|rétrécit/i.test(
      q,
    )
  ) {
    return localizeTopic(lang, 'kickback', {
      badge: 'Module 02 · Kickback & Entanglement',
      answer:
        'When a qubit becomes entangled with another wire, its individual Bloch vector shrinks inside the sphere (purity drops toward 0.50). In Deutsch-Jozsa, the ancilla must sit in the |−⟩ eigenstate so CX kicks back a pure phase without entangling the ancilla.',
      steps: [
        'Check the Bloch Spheres tab: a yellow "Entangled" badge means that wire is correlated with another qubit.',
        'In Deutsch-Jozsa, verify whether the ancilla starts with both X and H before the oracle CX.',
        'Review Lesson 2.1 (Preparing |−⟩) and Lesson 2.2 (Ancilla Separability).',
      ],
      followUp: 'Should an ancilla end in a mixed state or return to a pure product state?',
      actions: [
        { label: 'Module 02: Deutsch-Jozsa', to: '/courses/deutsch-jozsa-kickback' },
        { label: 'Debug Broken Deutsch-Jozsa', to: '/lab?lab=deutsch-jozsa&variant=broken' },
      ],
    });
  }

  // 4. Module 3 / Grover / Diffusion / Oracle
  if (/grover|diffusion|oracle|amplif|search|mean|25%|గ్రోవర్|ग्रोवर|குரோவர்/i.test(q)) {
    return localizeTopic(lang, 'grover', {
      badge: "Module 03 · Grover's Search",
      answer:
        'Grover’s oracle only flips the sign (phase) of the marked state—its squared amplitude |−0.5|² is still 25%, so probabilities stay flat until the diffusion operator (inversion about the mean) converts phase contrast into 100% probability.',
      steps: [
        'Step to the slice right after your oracle CZ and open Phase Wheels: verify |11⟩ points to ±180°.',
        'Follow with the diffusion reflection stage to cancel |00⟩, |01⟩, and |10⟩.',
        'Read Lesson 3.2 and test yourself on the Broken Grover challenge.',
      ],
      actions: [
        { label: "Module 03: Grover's Search", to: '/courses/grovers-search' },
        { label: 'Debug Broken Grover', to: '/lab?lab=grover-2q&variant=broken' },
      ],
    });
  }

  // 5. Endianness / QFT / Bit order / Teleportation / Rotation angles
  if (
    /endian|bit order|qft|fourier|swap|q\[0\]|teleport|rotation|rx|ry|rz|angle|టెలిపోర్ట్/i.test(
      q,
    )
  ) {
    return localizeTopic(lang, 'ordering', {
      badge: 'Ordering & Rotations',
      answer:
        'Qiskit and OpenQASM 3 use little-endian ket order |qₙ…q₁ q₀⟩ where q[0] is the rightmost bit. On multi-qubit transforms like 3-qubit QFT, omitting the final wire SWAP leaves the output bit-reversed; on single-qubit rotations (RX/RY/RZ), half-angle scaling shifts Bloch latitude/longitude.',
      steps: [
        'Check X q[0] in a 2-qubit circuit: it lights up |01⟩ (rightmost bit = q[0]).',
        'For QFT (3 qubits), inspect whether boundary wires are swapped at the end.',
        'For Teleportation, inspect q[0] and q[2] Bloch coordinates (x, y, z) after state prep.',
      ],
      actions: [
        { label: 'Debug Broken QFT (3q)', to: '/lab?lab=qft-3q&variant=broken' },
        { label: 'Debug Teleportation', to: '/lab?lab=teleportation&variant=broken' },
      ],
    });
  }

  // 6. Learning path / Start / Help
  if (
    /start|begin|learn|path|course|module|next|how|stuck|help|మొదలు|ఎక్కడ|कहाँ|शुरू|எங்கு|empiezo|commencer/i.test(
      q,
    )
  ) {
    return localizeTopic(lang, 'learning_path', {
      badge: 'Learning Path Guide',
      answer:
        'Start with Module 01 (Superposition & Entanglement), practice spotting missing phase in the Bell Lab, then progress through Deutsch-Jozsa (ancilla kickback) and Grover’s Search (diffusion interference).',
      steps: [
        '1. Take Module 01 Lessons 1.1–1.3 with interactive mini circuits.',
        '2. Open /lab and enable Predict-then-Observe before stepping through slices.',
        '3. Test your debugging speed in Break-the-Algorithm Challenges.',
        '4. Paste any failing OpenQASM 3 code right into this AI Agent for instant diagnostics!',
      ],
      actions: [
        { label: 'Start Module 01', to: '/courses/superposition-entanglement' },
        { label: 'Launch Quantum Lab', to: '/lab' },
        { label: 'Break-the-Algorithm', to: '/challenges' },
      ],
    });
  }

  // Default helpful response tailored to current route & language
  return localizeTopic(lang, 'default', {
    badge: 'QBridge AI Guide',
    answer:
      'I can debug your OpenQASM 3 code live, explain why a quantum circuit failed, clarify any Module (Superposition, Deutsch-Jozsa, Grover, QFT, Teleportation), or walk you through Bloch spheres and phase wheels.',
    steps: [
      'Paste OpenQASM 3 gates (e.g. `h q[0]; cx q[0], q[1];`) to run live syntax + statevector diagnostics.',
      'Or ask a concept question like "Why does Grover stay at 25% after the oracle?" or "Why did my Bloch sphere shrink?".',
    ],
    followUp: 'What module, error, or circuit are you working on right now?',
    actions: inferCourseActions(context.pathname),
  });
}
