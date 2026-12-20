import { type AgentLanguageCode } from '../lib/voiceAgent';

export interface LocalizedAgentUi {
  welcomeBadge: string;
  welcomeText: string;
  welcomeSteps: string[];
  placeholder: string;
  askButton: string;
  listeningLabel: string;
  autoSpeakLabel: string;
  listenButton: string;
  stopButton: string;
  starters: Array<{ label: string; prompt: string }>;
}

export const AGENT_UI_COPY: Record<AgentLanguageCode, LocalizedAgentUi> = {
  en: {
    welcomeBadge: 'Free Voice & Local AI Agent',
    welcomeText:
      'Hi! I am the QBridge AI Learning Agent. Speak or type any question about modules, paste OpenQASM 3 code for live diagnosis, or ask why a circuit diverges.',
    welcomeSteps: [
      'Paste OpenQASM 3 code directly to test it in the live quantum engine.',
      'Ask about Modules 01–03, phase kickback, Bloch purity, endianness, or Grover diffusion.',
    ],
    placeholder:
      'Ask by voice or text, or paste OpenQASM 3 code (Enter to send, Shift+Enter for new line)...',
    askButton: 'Ask AI Agent',
    listeningLabel: 'Listening in English…',
    autoSpeakLabel: 'Auto-Speak',
    listenButton: 'Listen',
    stopButton: 'Stop',
    starters: [
      { label: 'Where should I start?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'Debug OpenQASM snippet', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: 'Why is Bloch shrinking?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover stuck at 25%', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
  te: {
    welcomeBadge: 'ఉచిత వాయిస్ & లోకల్ AI ఏజెంట్',
    welcomeText:
      'నమస్కారం! నేను QBridge AI లెర్నింగ్ ఏజెంట్‌ను. మీరు తెలుగులో లేదా ఇంగ్లీష్‌లో వాయిస్‌తో అడగండి, లేదా OpenQASM 3 కోడ్ పేస్ట్ చేసి సర్క్యూట్ ఎక్కడ తప్పు ఉందో తెలుసుకోండి.',
    welcomeSteps: [
      'OpenQASM 3 కోడ్ ఇక్కడ పేస్ట్ చేస్తే లైవ్ క్వాంటమ్ ఇంజిన్‌లో చెక్ చేస్తాను.',
      'మాడ్యూల్స్ 01–03, ఫేజ్ కిక్‌బ్యాక్, బ్లాక్ స్పియర్, లేదా గ్రోవర్ డిఫ్యూజన్ గురించి అడగండి.',
    ],
    placeholder:
      'తెలుగు లేదా ఇంగ్లీష్‌లో టైప్ చేయండి, మైక్ నొక్కి మాట్లాడండి, లేదా OpenQASM కోడ్ పేస్ట్ చేయండి...',
    askButton: 'అడగండి',
    listeningLabel: 'తెలుగులో వింటున్నాను…',
    autoSpeakLabel: 'వాయిస్ సమాధానం',
    listenButton: 'వినండి',
    stopButton: 'ఆపు',
    starters: [
      { label: 'ఎక్కడ నుండి మొదలుపెట్టాలి?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'OpenQASM కోడ్ చెక్', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: 'Bloch sphere ఎందుకు చిన్నదవుతుంది?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover 25% వద్ద ఎందుకు ఆగింది?', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
  hi: {
    welcomeBadge: 'फ्री वॉइस और लोकल AI एजेंट',
    welcomeText:
      'नमस्ते! मैं QBridge AI लर्निंग एजेंट हूँ। आप बोलकर या लिखकर किसी भी मॉड्यूल के बारे में पूछ सकते हैं, या लाइव डिबगिंग के लिए OpenQASM 3 कोड पेस्ट कर सकते हैं।',
    welcomeSteps: [
      'लाइव क्वांटम इंजन में चलाने के लिए OpenQASM 3 कोड यहाँ पेस्ट करें।',
      'मॉड्यूल 01–03, फेज किकबैक, ब्लॉक स्फीयर, या ग्रोवर डिफ्यूजन के बारे में पूछें।',
    ],
    placeholder: 'अपना प्रश्न बोलें या लिखें, या OpenQASM 3 कोड पेस्ट करें...',
    askButton: 'पूछें',
    listeningLabel: 'हिन्दी में सुन रहा हूँ…',
    autoSpeakLabel: 'ऑटो-स्पीक',
    listenButton: 'सुनें',
    stopButton: 'रोकें',
    starters: [
      { label: 'कहाँ से शुरू करें?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'OpenQASM कोड जांचें', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: 'Bloch sphere क्यों सिकुड़ता है?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover 25% पर क्यों अटका है?', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
  ta: {
    welcomeBadge: 'இலவச குரல் & உள்ளூர் AI உதவியாளர்',
    welcomeText:
      'வணக்கம்! நான் QBridge AI கற்றல் உதவியாளர். குரல் மூலமாகவோ எழுத்து மூலமாகவோ கேளுங்கள், அல்லது OpenQASM 3 குறியீட்டை ஒட்டி நேரடி சோதனை செய்யுங்கள்.',
    welcomeSteps: [
      'நேரடி குவாண்டம் சோதனைக்கு OpenQASM 3 குறியீட்டை இங்கே ஒட்டவும்.',
      'Module 01–03, phase kickback, Bloch sphere, அல்லது Grover diffusion பற்றி கேளுங்கள்.',
    ],
    placeholder: 'தமிழில் அல்லது ஆங்கிலத்தில் கேளுங்கள், அல்லது OpenQASM குறியீட்டை ஒட்டவும்...',
    askButton: 'கேளுங்கள்',
    listeningLabel: 'தமிழில் கேட்கிறது…',
    autoSpeakLabel: 'குரல் பதில்',
    listenButton: 'கேள்',
    stopButton: 'நிறுத்து',
    starters: [
      { label: 'எங்கிருந்து தொடங்குவது?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'OpenQASM சோதனை', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: 'Bloch sphere ஏன் சுருங்குகிறது?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover ஏன் 25% இல் நிற்கிறது?', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
  es: {
    welcomeBadge: 'Agente AI Local con Voz Gratuita',
    welcomeText:
      '¡Hola! Soy el Agente de Aprendizaje QBridge. Habla o escribe cualquier duda sobre módulos, o pega código OpenQASM 3 para diagnosticarlo en vivo.',
    welcomeSteps: [
      'Pega código OpenQASM 3 aquí para ejecutarlo en el simulador cuántico en vivo.',
      'Pregunta sobre los Módulos 01–03, phase kickback, esfera de Bloch o difusión de Grover.',
    ],
    placeholder: 'Habla o escribe tu pregunta, o pega código OpenQASM 3...',
    askButton: 'Preguntar',
    listeningLabel: 'Escuchando en español…',
    autoSpeakLabel: 'Voz automática',
    listenButton: 'Escuchar',
    stopButton: 'Detener',
    starters: [
      { label: '¿Por dónde empiezo?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'Probar OpenQASM', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: '¿Por qué encoge Bloch?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover en 25%', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
  fr: {
    welcomeBadge: 'Agent IA Local avec Voix Gratuite',
    welcomeText:
      'Bonjour ! Je suis l’Agent d’Apprentissage QBridge. Posez vos questions à la voix ou par écrit, ou collez du code OpenQASM 3 pour un diagnostic en direct.',
    welcomeSteps: [
      'Collez votre code OpenQASM 3 ici pour le simuler en direct.',
      'Posez des questions sur les Modules 01–03, le phase kickback, la sphère de Bloch ou Grover.',
    ],
    placeholder: 'Parlez ou écrivez votre question, ou collez du code OpenQASM 3...',
    askButton: 'Demander',
    listeningLabel: 'Écoute en français…',
    autoSpeakLabel: 'Lecture vocale',
    listenButton: 'Écouter',
    stopButton: 'Arrêter',
    starters: [
      { label: 'Par où commencer ?', prompt: 'Where should I start learning quantum algorithms in QBridge?' },
      { label: 'Tester OpenQASM', prompt: 'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];' },
      { label: 'Pourquoi Bloch rétrécit ?', prompt: 'Why is my Bloch sphere shrinking in Deutsch-Jozsa?' },
      { label: 'Grover bloqué à 25%', prompt: 'Why does Grover stay at 25% probability after the oracle?' },
    ],
  },
};

export type TopicKey =
  | 'guardrail'
  | 'bell'
  | 'kickback'
  | 'grover'
  | 'ordering'
  | 'learning_path'
  | 'default';

interface LocalizedTopicContent {
  badge: string;
  answer: string;
  steps: string[];
  followUp?: string;
}

export const TOPIC_RESPONSES: Record<
  Exclude<AgentLanguageCode, 'en'>,
  Record<TopicKey, LocalizedTopicContent>
> = {
  te: {
    guardrail: {
      badge: 'Socratic మార్గదర్శి',
      answer:
        'నేను పూర్తి సమాధానం లేదా corrected gate list నేరుగా ఇవ్వను—మీరే ఎక్కడ తప్పు ఉందో కనుగొనేలా step-by-step గైడ్ చేస్తాను.',
      steps: [
        'మీ ప్రస్తుత OpenQASM 3 కోడ్ ఇక్కడ పేస్ట్ చేయండి; ఏ లైన్ లేదా క్యూబిట్ diverge అవుతుందో చెబుతాను.',
        'Lab లో Broken variant ఓపెన్ చేసి Phase Wheels మరియు Bloch Spheres చూడండి.',
      ],
      followUp: 'మీరు ప్రస్తుతం ఏ మాడ్యూల్ లేదా సర్క్యూట్ మీద పనిచేస్తున్నారు?',
    },
    bell: {
      badge: 'Module 01 · సూపర్‌పొజిషన్ & ఫేజ్',
      answer:
        'ప్రాబబిలిటీలు (|α|²) మాత్రమే చూస్తే ఫేజ్ యాంగిల్స్ కనిపించవు. గ్లోబల్ ఫేజ్ అన్ని స్టేట్స్‌ను ఒకేలా తిప్పుతుంది కాబట్టి కొలతలను మార్చదు, కానీ రిలేటివ్ ఫేజ్ తర్వాత వచ్చే గేట్ల ఇంటర్‌ఫియరెన్స్‌ను పూర్తిగా మారుస్తుంది.',
      steps: [
        'Lab లో Phase Wheels ట్యాబ్‌లోకి వెళ్లి ప్రతి స్టేట్ యొక్క బాణం కోణం చూడండి.',
        'Amplitudes ట్యాబ్‌లో డిగ్రీ లేబుల్స్ మరియు డయాగనల్ ప్యాటర్న్స్ గమనించండి.',
        'Module 01 (Lesson 1.1 & 1.3) మరియు Broken Bell State ల్యాబ్ ప్రాక్టీస్ చేయండి.',
      ],
      followUp: 'మీరు Broken Bell ల్యాబ్‌ను ఇప్పుడు టెస్ట్ చేయాలనుకుంటున్నారా?',
    },
    kickback: {
      badge: 'Module 02 · కిక్‌బ్యాక్ & ఎంటాంగిల్‌మెంట్',
      answer:
        'రెండు క్యూబిట్స్ ఎంటాంగిల్ అయినప్పుడు, ప్రతి క్యూబిట్ యొక్క బ్లాక్ వెక్టర్ గోళం లోపలికి కుదించుకుపోతుంది (purity 0.50 వైపు తగ్గుతుంది). Deutsch-Jozsa లో అన్సిల్లా క్యూబిట్ |−⟩ స్టేట్‌లో ఉంటేనే ఎంటాంగిల్ అవ్వకుండా ప్యూర్ ఫేజ్ కిక్‌బ్యాక్ జరుగుతుంది.',
      steps: [
        'Bloch Spheres ట్యాబ్‌లో పసుపు రంగు "Entangled" బ్యాడ్జ్ ఉందో లేదో చూడండి.',
        'ఒరాకిల్ CX ముందు అన్సిల్లాపై X మరియు H గేట్లు ఉన్నాయో లేదో చెక్ చేయండి.',
        'Lesson 2.1 మరియు 2.2 చదవండి.',
      ],
      followUp: 'అల్గారిథమ్ చివరలో అన్సిల్లా pure state లో ఉండాలా లేక entangled గా ఉండాలా?',
    },
    grover: {
      badge: 'Module 03 · గ్రోవర్ సెర్చ్',
      answer:
        'గ్రోవర్ ఒరాకిల్ కేవలం టార్గెట్ స్టేట్ యొక్క గుర్తును (−) మాత్రమే మారుస్తుంది. దాని వర్గ పరిమాణం ఇంకా 25% గానే ఉంటుంది కాబట్టి, diffusion step (inversion about the mean) రన్ చేసే వరకు ప్రాబబిలిటీలు సమానంగానే కనిపిస్తాయి.',
      steps: [
        'CZ గేట్ తర్వాత ఉన్న స్లైస్‌కు వెళ్లి Phase Wheels లో |11⟩ ±180° వద్ద ఉందో చూడండి.',
        'తర్వాత diffusion ఇంటర్‌ఫియరెన్స్ ద్వారా |11⟩ ను 100% కి పెంచండి.',
      ],
    },
    ordering: {
      badge: 'బిట్ ఆర్డర్ & రొటేషన్స్',
      answer:
        'Qiskit మరియు OpenQASM 3 లో q[0] కుడివైపు చివరి బిట్ (little-endian). 3-qubit QFT చివరలో SWAP మర్చిపోతే అవుట్‌పుట్ రివర్స్ అవుతుంది. RX/RY/RZ కోణాలు బ్లాక్ స్పియర్ దిశను మారుస్తాయి.',
      steps: [
        '2-qubit సర్క్యూట్‌లో X q[0] వేస్తే |01⟩ వస్తుంది (కుడివైపు బిట్ = q[0]).',
        'QFT చివరలో బౌండరీ SWAP ఉందో లేదో చెక్ చేయండి.',
      ],
    },
    learning_path: {
      badge: 'లెర్నింగ్ పాత్ గైడ్',
      answer:
        'ముందుగా Module 01 (Superposition & Entanglement) తో ప్రారంభించండి, తర్వాత Bell Lab లో ఫేజ్ బగ్స్ గుర్తించండి, ఆపై Deutsch-Jozsa మరియు Grover సెర్చ్ నేర్చుకోండి.',
      steps: [
        '1. Module 01 లోని 1.1–1.3 పాఠాలు మినీ సర్క్యూట్‌లతో చదవండి.',
        '2. Lab లో Predict-then-Observe ఆన్ చేసి స్టెప్-బై-స్టెప్ చూడండి.',
        '3. ఏదైనా OpenQASM కోడ్ తప్పు ఉంటే ఇక్కడే పేస్ట్ చేసి నన్ను అడగండి.',
      ],
    },
    default: {
      badge: 'QBridge AI గైడ్',
      answer:
        'నేను మీ OpenQASM 3 కోడ్‌ను లైవ్‌లో చెక్ చేయగలను, సర్క్యూట్ ఎందుకు ఫెయిల్ అయిందో వివరించగలను, మరియు Modules 01–03 లేదా బ్లాక్ స్పియర్ కాన్సెప్ట్స్ సులభంగా నేర్పించగలను.',
      steps: [
        'OpenQASM 3 కోడ్ పేస్ట్ చేసి లైవ్ సిమ్యులేషన్ చూడండి.',
        'లేదా "Grover 25% వద్ద ఎందుకు ఆగింది?" లేదా "Bloch sphere ఎందుకు చిన్నదవుతుంది?" అని అడగండి.',
      ],
      followUp: 'మీరు ఇప్పుడు ఏ మాడ్యూల్ లేదా కోడ్ సమస్యపై సహాయం కోరుతున్నారు?',
    },
  },
  hi: {
    guardrail: {
      badge: 'सुकराती मार्गदर्शक',
      answer:
        'मैं सीधे पूरा सही कोड या गेट लिस्ट नहीं दूँगा, ताकि आप खुद समझ सकें कि सर्किट कहाँ और क्यों गलत हुआ।',
      steps: [
        'अपना OpenQASM 3 कोड यहाँ पेस्ट करें; मैं बताऊँगा कि किस लाइन या क्यूबिट पर गड़बड़ है।',
        'Lab में Broken वैरिएंट खोलकर Phase Wheels और Bloch Spheres देखें।',
      ],
      followUp: 'आप अभी किस मॉड्यूल या सर्किट पर काम कर रहे हैं?',
    },
    bell: {
      badge: 'Module 01 · सुपरपोजिशन और फेज',
      answer:
        'सिर्फ प्रोबेबिलिटी (|α|²) देखने से फेज एंगल छिप जाते हैं। ग्लोबल फेज माप को नहीं बदलता, लेकिन रिलेटिव फेज आगे के गेट्स के इंटरफेरेंस को पूरी तरह बदल देता है।',
      steps: [
        'Lab के Phase Wheels टैब में हर बेसिस स्टेट का एंगल देखें।',
        'Amplitudes में डिग्री लेबल और डायगोनल पैटर्न चेक करें।',
        'Module 01 और Broken Bell State लैब का अभ्यास करें।',
      ],
    },
    kickback: {
      badge: 'Module 02 · किकबैक और एंटैंगलमेंट',
      answer:
        'जब क्यूबिट्स एंटैंगल होते हैं, तो व्यक्तिगत Bloch वेक्टर गोले के अंदर सिकुड़ जाता है (purity 0.50 की ओर)। Deutsch-Jozsa में ancilla को |−⟩ स्टेट में रखना जरूरी है ताकि वह अलग (separable) रहे।',
      steps: [
        'Bloch Spheres टैब में पीला "Entangled" बैज देखें।',
        'जाँचें कि ऑरेकल CX से पहले ancilla पर X और H दोनों हैं या नहीं।',
      ],
    },
    grover: {
      badge: 'Module 03 · ग्रोवर सर्च',
      answer:
        'ग्रोवर का ऑरेकल केवल टारगेट स्टेट का साइन (−) पलटता है। वर्ग करने पर प्रोबेबिलिटी अभी भी 25% ही रहती है जब तक diffusion स्टेप इंटरफेरेंस से सही उत्तर को 100% न कर दे।',
      steps: [
        'CZ गेट के बाद Phase Wheels में देखें कि |11⟩ का एंगल ±180° है।',
        'इसके बाद diffusion स्टेप जोड़कर एम्प्लिट्यूड बढ़ाएं।',
      ],
    },
    ordering: {
      badge: 'बिट ऑर्डर और रोटेशन',
      answer:
        'Qiskit और OpenQASM 3 में q[0] सबसे दाईं ओर का बिट (little-endian) होता है। 3-qubit QFT के अंत में SWAP भूलने पर आउटपुट उल्टा हो जाता है।',
      steps: [
        '2-qubit सर्किट में X q[0] लगाने पर |01⟩ मिलता है।',
        'QFT के अंत में बाउंड्री SWAP की जाँच करें।',
      ],
    },
    learning_path: {
      badge: 'लर्निंग पाथ गाइड',
      answer:
        'Module 01 (Superposition & Entanglement) से शुरुआत करें, फिर Bell Lab में फेज बग्स ठीक करें, और उसके बाद Deutsch-Jozsa व Grover सीखें।',
      steps: [
        '1. Module 01 के लेसन 1.1–1.3 पढ़ें।',
        '2. Lab में Predict-then-Observe के साथ स्टेप-बाय-स्टेप देखें।',
        '3. कोई भी OpenQASM कोड यहाँ पेस्ट करके तुरंत जांचें।',
      ],
    },
    default: {
      badge: 'QBridge AI गाइड',
      answer:
        'मैं आपका OpenQASM 3 कोड लाइव चलाकर त्रुटियां बता सकता हूँ, और किसी भी मॉड्यूल, Bloch स्फीयर या फेज बग को आसान भाषा में समझा सकता हूँ।',
      steps: [
        'लाइव जांच के लिए OpenQASM 3 कोड पेस्ट करें।',
        'या पूछें कि आपका सर्किट या मॉड्यूल कैसे काम करता है।',
      ],
      followUp: 'आप किस टॉपिक या एरर में मदद चाहते हैं?',
    },
  },
  ta: {
    guardrail: {
      badge: 'வழிகாட்டி விதி',
      answer:
        'நான் முழுமையான சரியான குறியீட்டை நேரடியாகத் தர மாட்டேன்—எந்த slice மற்றும் qubit இல் பிழை உள்ளது என்பதை நீங்களே கண்டறிய வழிகாட்டுவேன்.',
      steps: [
        'உங்கள் OpenQASM 3 குறியீட்டை இங்கே ஒட்டவும்; எந்த வரியில் பிழை உள்ளது என்று சொல்கிறேன்.',
      ],
    },
    bell: {
      badge: 'Module 01 · Superposition & Phase',
      answer:
        'நிகழ்தகவுகள் (|α|²) மட்டும் phase கோணங்களை மறைக்கின்றன. Relative phase அடுத்த gate-களின் interference-ஐ முழுமையாக மாற்றும்.',
      steps: [
        'Lab-ல் Phase Wheels மற்றும் Amplitudes tab-ஐச் சரிபார்க்கவும்.',
        'Module 01 மற்றும் Broken Bell State lab-ஐ முயற்சிக்கவும்.',
      ],
    },
    kickback: {
      badge: 'Module 02 · Kickback & Entanglement',
      answer:
        'Qubit-கள் entangle ஆகும்போது தனித்தனி Bloch vector சுருங்கும் (purity குறையும்). Deutsch-Jozsa-வில் ancilla |−⟩ நிலையில் இருக்க வேண்டும்.',
      steps: [
        'Bloch Spheres tab-ல் "Entangled" badge உள்ளதா எனப் பார்க்கவும்.',
      ],
    },
    grover: {
      badge: "Module 03 · Grover's Search",
      answer:
        'Oracle target state-ன் குறியை (−) மட்டுமே மாற்றும். Diffusion படி இல்லாமல் நிகழ்தகவு 25% ஆகவே இருக்கும்.',
      steps: [
        'CZ பிறகு Phase Wheels-ல் |11⟩ ±180° உள்ளதா எனப் பார்க்கவும்.',
      ],
    },
    ordering: {
      badge: 'Bit Order & Rotations',
      answer:
        'Qiskit மற்றும் OpenQASM 3-ல் q[0] வலதுபுற கடைசி bit ஆகும் (little-endian). 3-qubit QFT முடிவில் SWAP தவறினால் bit வரிசை தலைகீழாகும்.',
      steps: ['QFT முடிவில் boundary SWAP உள்ளதா எனச் சரிபார்க்கவும்.'],
    },
    learning_path: {
      badge: 'கற்றல் வழிகாட்டி',
      answer:
        'Module 01-ல் தொடங்கி Bell, Deutsch-Jozsa, மற்றும் Grover வரிசையில் கற்கவும்.',
      steps: [
        '1. Module 01 பாடங்களை முடிக்கவும்.',
        '2. Lab-ல் step-by-step இயக்கிப் பார்க்கவும்.',
      ],
    },
    default: {
      badge: 'QBridge AI உதவியாளர்',
      answer:
        'OpenQASM 3 குறியீட்டை நேரடியாகப் பரிசோதிக்கவும், Modules 01–03 அல்லது quantum பிழைகளைப் புரிந்துகொள்ளவும் நான் உதவுவேன்.',
      steps: ['உங்கள் OpenQASM 3 குறியீட்டை ஒட்டவும் அல்லது கேள்வியைக் கேளுங்கள்.'],
    },
  },
  es: {
    guardrail: {
      badge: 'Guía Socrática',
      answer:
        'No mostraré el circuito corregido completo; te guiaré para que identifiques exactamente en qué slice y qubit ocurre la divergencia.',
      steps: ['Pega tu código OpenQASM 3 aquí para analizarlo slice por slice.'],
    },
    bell: {
      badge: 'Módulo 01 · Superposición y Fase',
      answer:
        'Las probabilidades ocultan el ángulo de fase. La fase relativa cambia cómo interfieren los estados en las siguientes compuertas.',
      steps: [
        'Revisa Phase Wheels y Amplitudes en el Lab.',
        'Practica con el Módulo 01 y el laboratorio Broken Bell.',
      ],
    },
    kickback: {
      badge: 'Módulo 02 · Kickback y Entrelazamiento',
      answer:
        'Cuando dos qubits se entrelazan, su vector de Bloch individual se encoge hacia el centro (pureza < 1). En Deutsch-Jozsa, la ancilla debe permanecer en |−⟩.',
      steps: ['Abre Bloch Spheres y revisa si la ancilla muestra la etiqueta "Entangled".'],
    },
    grover: {
      badge: 'Módulo 03 · Búsqueda de Grover',
      answer:
        'El oráculo solo invierte la fase del estado marcado; todas las probabilidades siguen en 25% hasta ejecutar el paso de difusión.',
      steps: ['Comprueba en Phase Wheels que |11⟩ tenga fase ±180° tras CZ.'],
    },
    ordering: {
      badge: 'Orden de Bits y Rotaciones',
      answer:
        'En Qiskit y OpenQASM 3, q[0] es el bit menos significativo (derecha). En QFT de 3 qubits, olvidar el SWAP final invierte el orden de bits.',
      steps: ['Verifica el orden de cables y el SWAP final en QFT.'],
    },
    learning_path: {
      badge: 'Ruta de Aprendizaje',
      answer:
        'Comienza con el Módulo 01 (Superposición y Entrelazamiento), continúa con Deutsch-Jozsa y luego Grover.',
      steps: ['1. Completa el Módulo 01.', '2. Usa Predict-then-Observe en /lab.'],
    },
    default: {
      badge: 'Guía AI de QBridge',
      answer:
        'Puedo analizar tu código OpenQASM 3 en vivo y explicarte cualquier módulo, esfera de Bloch o error de fase.',
      steps: ['Pega un fragmento OpenQASM 3 o escribe tu duda.'],
    },
  },
  fr: {
    guardrail: {
      badge: 'Garde-fou Socratique',
      answer:
        'Je ne donne pas la solution complète toute faite, afin que vous repériez vous-même le slice et le qubit qui divergent.',
      steps: ['Collez votre code OpenQASM 3 ici pour une analyse en direct.'],
    },
    bell: {
      badge: 'Module 01 · Superposition & Phase',
      answer:
        'Les probabilités masquent la phase. La phase relative contrôle l’interférence constructive ou destructive aux portes suivantes.',
      steps: ['Inspectez Phase Wheels et Amplitudes dans le Lab.'],
    },
    kickback: {
      badge: 'Module 02 · Kickback & Intrication',
      answer:
        'Lorsqu’un qubit est intriqué, son vecteur de Bloch rétrécit à l’intérieur de la sphère. Dans Deutsch-Jozsa, l’ancilla doit rester en |−⟩.',
      steps: ['Vérifiez le badge "Entangled" dans Bloch Spheres.'],
    },
    grover: {
      badge: 'Module 03 · Algorithme de Grover',
      answer:
        'L’oracle inverse uniquement le signe de l’état marqué ; les probabilités restent à 25% tant que l’étape de diffusion n’a pas été appliquée.',
      steps: ['Vérifiez la phase ±180° sur |11⟩ après CZ dans Phase Wheels.'],
    },
    ordering: {
      badge: 'Ordre des Qubits & Rotations',
      answer:
        'En OpenQASM 3 / Qiskit, q[0] est le bit le plus à droite (little-endian). Oublier le SWAP final en QFT inverse l’ordre des bits.',
      steps: ['Vérifiez le SWAP final dans QFT 3 qubits.'],
    },
    learning_path: {
      badge: 'Parcours d’Apprentissage',
      answer:
        'Commencez par le Module 01, puis explorez Deutsch-Jozsa et Grover avec Predict-then-Observe dans le Lab.',
      steps: ['1. Suivez le Module 01.', '2. Testez vos circuits dans /lab.'],
    },
    default: {
      badge: 'Guide IA QBridge',
      answer:
        'Je peux simuler et diagnostiquer votre code OpenQASM 3 en direct, ou vous expliquer les modules et erreurs quantiques.',
      steps: ['Collez du code OpenQASM 3 ou posez une question.'],
    },
  },
};
