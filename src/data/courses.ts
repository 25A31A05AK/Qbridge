export interface LessonResource {
  title: string;
  kind: 'Lab' | 'Reference' | 'Checklist';
  to: string;
  description: string;
}

export interface LessonDefinition {
  id: string;
  number: string;
  title: string;
  duration: string;
  summary: string;
  sections: Array<{
    heading: string;
    body: string;
    keyTakeaway?: string;
  }>;
  miniCircuitTitle: string;
  miniCircuitQasm: string;
  resources: LessonResource[];
}

export interface CourseDefinition {
  id: string;
  moduleNumber: string;
  title: string;
  subtitle: string;
  description: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  topics: string[];
  duration: string;
  durationMinutes: number;
  labCount: number;
  sampleProgressPct: number;
  linkedLabId: string;
  learningOutcomes: string[];
  lessons: LessonDefinition[];
}

export const SAMPLE_COURSES: CourseDefinition[] = [
  {
    id: 'superposition-entanglement',
    moduleNumber: '01',
    title: 'Superposition & Entanglement',
    subtitle: 'From single-qubit Bloch rotations to Bell pairs and relative phase',
    description:
      'Build intuition for complex amplitudes, Bloch sphere rotations, CNOT entanglement, and why relative phase vanishes in computational-basis measurements.',
    level: 'Beginner',
    topics: ['Superposition', 'Entanglement', 'Phase', 'Measurement'],
    duration: '45 min',
    durationMinutes: 45,
    labCount: 2,
    sampleProgressPct: 67,
    linkedLabId: 'bell-state',
    learningOutcomes: [
      'Predict single-qubit probabilities and Bloch vectors after H, X, Z, and RY gates.',
      'Distinguish global phase from observable relative phase in Bell states.',
      'Explain why an entangled qubit’s reduced Bloch vector shrinks inside the sphere.',
    ],
    lessons: [
      {
        id: 'hadamard-and-bloch',
        number: '1.1',
        title: 'Hadamard Superposition on the Bloch Sphere',
        duration: '15 min',
        summary:
          'See how H rotates |0⟩ onto the equator |+⟩ and why probabilities alone hide azimuthal phase.',
        sections: [
          {
            heading: 'Amplitudes Before Probabilities',
            body: 'A single qubit state α|0⟩ + β|1⟩ carries both magnitude and phase. Applying Hadamard H to |0⟩ splits the state equally into |+⟩ = (|0⟩ + |1⟩)/√2, placing the Bloch vector on +X.',
            keyTakeaway:
              'Measurement collapses outcomes according to |α|² and |β|², hiding the sign between them until interference occurs.',
          },
          {
            heading: 'Relative Phase Around the Equator',
            body: 'Adding a Z gate flips |+⟩ into |−⟩ = (|0⟩ − |1⟩)/√2. Both states measure 50% |0⟩ and 50% |1⟩, yet a second Hadamard sends |+⟩ back to |0⟩ and |−⟩ to |1⟩.',
          },
        ],
        miniCircuitTitle: 'Superposition & Phase Flip (H -> Z -> H)',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[1] q;',
          'bit[1] c;',
          'h q[0];',
          'z q[0];',
          'h q[0];',
        ].join('\n'),
        resources: [
          {
            title: 'Open Bell State Lab',
            kind: 'Lab',
            to: '/lab?lab=bell-state',
            description: 'Step through |Φ−⟩ preparation and inspect phase wheels.',
          },
          {
            title: 'Broken Bell Challenge',
            kind: 'Checklist',
            to: '/lab?lab=bell-state&variant=broken',
            description: 'Diagnose why missing a phase gate fails verification.',
          },
        ],
      },
      {
        id: 'cnot-and-bell-pairs',
        number: '1.2',
        title: 'Entangling Two Qubits with CNOT',
        duration: '15 min',
        summary:
          'Observe how CX correlates two wires into |Φ+⟩ and shrinks each individual Bloch vector to length 0.',
        sections: [
          {
            heading: 'From Product State to Bell State',
            body: 'Start with H on q[0] to obtain (|00⟩ + |01⟩)/√2 (little-endian). Applying CX(q[0], q[1]) flips q[1] only when q[0] = 1, producing (|00⟩ + |11⟩)/√2.',
            keyTakeaway:
              'Neither qubit can be described independently anymore; tracing out either partner yields a maximally mixed state with purity 0.50.',
          },
        ],
        miniCircuitTitle: 'Bell Pair |Φ−⟩',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'h q[0];',
          'z q[0];',
          'cx q[0], q[1];',
        ].join('\n'),
        resources: [
          {
            title: 'Launch Bell Lab',
            kind: 'Lab',
            to: '/lab?lab=bell-state',
            description: 'Inspect reduced Bloch purity = 0.50 on both qubits.',
          },
        ],
      },
      {
        id: 'phase-vs-global',
        number: '1.3',
        title: 'Relative Phase vs Global Phase',
        duration: '15 min',
        summary:
          'Verify why an overall phase factor e^(iγ) leaves interference unchanged while relative phase drives entanglement.',
        sections: [
          {
            heading: 'Why Global Phase Is Unobservable',
            body: 'Multiplying every basis amplitude by e^(iγ) rotates all phase wheels by the same angle without changing inner products |⟨ψ_ref|ψ⟩|² or measurement probabilities.',
            keyTakeaway:
              'QBridge’s diagnosis engine checks state fidelity modulo global phase so equivalent circuits pass automatically.',
          },
        ],
        miniCircuitTitle: 'Relative Phase S Gate Check',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'h q[0];',
          's q[0];',
          'cx q[0], q[1];',
        ].join('\n'),
        resources: [
          {
            title: 'Try Break-the-Algorithm',
            kind: 'Reference',
            to: '/challenges',
            description: 'Practice spotting missing phase gates in challenges.',
          },
        ],
      },
    ],
  },
  {
    id: 'deutsch-jozsa-kickback',
    moduleNumber: '02',
    title: 'Deutsch-Jozsa & Phase Kickback',
    subtitle: 'Eigenstates, ancilla preparation, and clean separability',
    description:
      'Master phase kickback from target ancillas back to query registers, and diagnose why un-prepared or uncomputed ancillas ruin interference.',
    level: 'Intermediate',
    topics: ['Phase', 'Interference', 'Oracles', 'Entanglement'],
    duration: '60 min',
    durationMinutes: 60,
    labCount: 2,
    sampleProgressPct: 33,
    linkedLabId: 'deutsch-jozsa',
    learningOutcomes: [
      'Prepare an ancilla in |−⟩ so a bit-flip oracle kicks back a (−1)^f(x) phase.',
      'Spot ancilla entanglement on the Bloch sphere when kickback fails.',
      'Apply little-endian ket ordering consistently across multi-qubit oracles.',
    ],
    lessons: [
      {
        id: 'minus-eigenstate',
        number: '2.1',
        title: 'Preparing the |−⟩ Eigenstate for Kickback',
        duration: '20 min',
        summary:
          'Discover why X followed by H on the ancilla turns a classical XOR oracle into a phase oracle.',
        sections: [
          {
            heading: 'Why |−⟩ Is Special for X',
            body: 'Because X|−⟩ = −|−⟩, a CNOT targeting an ancilla in |−⟩ leaves the ancilla completely unchanged and instead multiplies the control’s |1⟩ amplitude by −1.',
            keyTakeaway:
              'If the ancilla is left in |1⟩ instead of |−⟩, CNOT entangles query and ancilla rather than kicking back a pure phase.',
          },
        ],
        miniCircuitTitle: 'Deutsch-Jozsa Balanced Oracle',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'x q[1];',
          'h q[0];',
          'h q[1];',
          'cx q[0], q[1];',
          'h q[0];',
        ].join('\n'),
        resources: [
          {
            title: 'Debug Broken Deutsch-Jozsa',
            kind: 'Lab',
            to: '/lab?lab=deutsch-jozsa&variant=broken',
            description: 'See q[1] shrink inside the Bloch sphere when H q[1] is missing.',
          },
        ],
      },
      {
        id: 'ancilla-uncomputation',
        number: '2.2',
        title: 'Ancilla Separability & Uncomputation',
        duration: '20 min',
        summary:
          'Learn how residual entanglement with temporary work wires destroys destructive interference.',
        sections: [
          {
            heading: 'Interference Requires Coherence',
            body: 'When a query qubit remains entangled with an ancilla, paths |0⟩ and |1⟩ carry orthogonal ancilla tags and can no longer interfere during the final Hadamard layer.',
          },
        ],
        miniCircuitTitle: 'Entangled Ancilla Failure Mode',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'x q[1];',
          'h q[0];',
          'cx q[0], q[1];',
          'h q[0];',
        ].join('\n'),
        resources: [
          {
            title: 'Open Deutsch-Jozsa Reference',
            kind: 'Lab',
            to: '/lab?lab=deutsch-jozsa',
            description: 'Compare reference separability against the broken circuit.',
          },
        ],
      },
      {
        id: 'endianness-conventions',
        number: '2.3',
        title: 'Little-Endian Qubit Ordering',
        duration: '20 min',
        summary:
          'Avoid off-by-reversal bugs between textbook ket notation and Qiskit/OpenQASM bit order.',
        sections: [
          {
            heading: 'Rightmost Bit Is q[0]',
            body: 'In Qiskit-style OpenQASM, |01⟩ means q[1]=0 and q[0]=1. Multi-qubit algorithms like 3-qubit QFT require SWAP boundaries when wires are ordered from MSB to LSB.',
          },
        ],
        miniCircuitTitle: 'Endianness Check (X q[0])',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'x q[0];',
        ].join('\n'),
        resources: [
          {
            title: 'Explore Broken 3-Qubit QFT',
            kind: 'Lab',
            to: '/lab?lab=qft-3q&variant=broken',
            description: 'Inspect how omitting the final SWAP flips bit order.',
          },
        ],
      },
    ],
  },
  {
    id: 'grovers-search',
    moduleNumber: '03',
    title: "Grover's Search",
    subtitle: 'Phase oracles, inversion about the mean, and amplitude amplification',
    description:
      'Step through Grover’s 2-qubit search slice by slice to see why marking a state with a phase flip does nothing until diffusion interferes.',
    level: 'Intermediate',
    topics: ['Interference', 'Oracles', 'Phase'],
    duration: '65 min',
    durationMinutes: 65,
    labCount: 2,
    sampleProgressPct: 0,
    linkedLabId: 'grover-2q',
    learningOutcomes: [
      'Construct a phase-flip oracle for a target 2-qubit basis state using CZ.',
      'Explain why uniform probabilities persist immediately after the oracle.',
      'Trace how the diffusion operator reflects amplitudes about the mean to reach 100% probability.',
    ],
    lessons: [
      {
        id: 'phase-oracle-marking',
        number: '3.1',
        title: 'Marking the Target Without Changing Probabilities',
        duration: '20 min',
        summary:
          'Observe |11⟩ flip from +0.50 to −0.50 after CZ while measurement probabilities stay 25% each.',
        sections: [
          {
            heading: 'Invisible Until Diffusion',
            body: 'After H on both qubits, every basis state has amplitude +1/2. CZ negates only |11⟩ to −1/2. Every squared magnitude |±1/2|² is still 1/4!',
            keyTakeaway:
              'Phase marking creates the contrast that diffusion converts into probability.',
          },
        ],
        miniCircuitTitle: 'Grover Oracle Only (Pre-Diffusion)',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'h q[0];',
          'h q[1];',
          'cz q[0], q[1];',
        ].join('\n'),
        resources: [
          {
            title: 'Inspect Broken Grover in Lab',
            kind: 'Lab',
            to: '/lab?lab=grover-2q&variant=broken',
            description: 'Run the diagnosis engine on a Grover circuit missing diffusion.',
          },
        ],
      },
      {
        id: 'diffusion-reflection',
        number: '3.2',
        title: 'Inversion About the Mean (Diffusion)',
        duration: '25 min',
        summary:
          'Walk through H → X → CZ → X → H to watch unmarked states cancel to 0 and |11⟩ jump to 100%.',
        sections: [
          {
            heading: 'Geometric Reflection',
            body: 'The mean of (+1/2, +1/2, +1/2, −1/2) is +1/4. Reflecting each amplitude across +1/4 sends +1/2 → 0 and −1/2 → +1.0!',
          },
        ],
        miniCircuitTitle: 'Full 2-Qubit Grover Search',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[2] q;',
          'bit[2] c;',
          'h q[0];',
          'h q[1];',
          'cz q[0], q[1];',
          'h q[0];',
          'h q[1];',
          'x q[0];',
          'x q[1];',
          'cz q[0], q[1];',
          'x q[0];',
          'x q[1];',
          'h q[0];',
          'h q[1];',
        ].join('\n'),
        resources: [
          {
            title: 'Launch Full Grover Lab',
            kind: 'Lab',
            to: '/lab?lab=grover-2q',
            description: 'Step through all slices in the interactive lab.',
          },
        ],
      },
      {
        id: 'rotation-sensitivity',
        number: '3.3',
        title: 'Rotation Angles & Over-Rotation',
        duration: '20 min',
        summary:
          'Understand how Grover iterations and continuous RY/P rotations behave when angles overshoot.',
        sections: [
          {
            heading: 'Continuous Angles in Quantum Circuits',
            body: 'Just as too many Grover steps rotate past the target state, an inaccurate RY or P angle leaves unwanted amplitude in orthogonal states.',
          },
        ],
        miniCircuitTitle: 'Tilted State Preparation RY(π/3)',
        miniCircuitQasm: [
          'OPENQASM 3.0;',
          'include "stdgates.inc";',
          'qubit[1] q;',
          'bit[1] c;',
          'ry(pi/3) q[0];',
        ].join('\n'),
        resources: [
          {
            title: 'Teleportation Angle Lab',
            kind: 'Lab',
            to: '/lab?lab=teleportation&variant=broken',
            description: 'Diagnose wrong_rotation_angle on a 3-qubit teleportation circuit.',
          },
        ],
      },
    ],
  },
];
