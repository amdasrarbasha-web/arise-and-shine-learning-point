// Daily 24-Hour (IST) Syllabus-Aligned MCQ Generator
// Supports Tamil Nadu Matric / Samacheer Kalvi & CBSE (NCERT) across Classes 1 to 12

function getTodayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
}

function parseClassNumber(gradeStr) {
  const m = String(gradeStr || '').match(/\d+/);
  if (m) return Math.min(12, Math.max(1, parseInt(m[0], 10)));
  return 5;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seedStr) {
  let a = hashSeed(seedStr);
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumOptions(correct, rng, step = 1) {
  const opts = new Set([correct]);
  let guard = 0;
  while (opts.size < 4 && guard < 40) {
    guard++;
    const delta = (Math.floor(rng() * 7) - 3) * step;
    const cand = correct + (delta === 0 ? step * 2 : delta);
    if (cand >= 0 || correct < 0) opts.add(cand);
  }
  while (opts.size < 4) opts.add(correct + opts.size * step);
  const shuffled = shuffleWithRng(Array.from(opts).map(String), rng);
  return { options: shuffled, answerIndex: shuffled.indexOf(String(correct)) };
}

function generateMathQuestions(classNum, board, rng) {
  const qs = [];
  for (let i = 0; i < 15; i++) {
    let q = '';
    let ans = 0;
    let step = 1;

    if (classNum <= 2) {
      const a = 5 + Math.floor(rng() * 35);
      const b = 2 + Math.floor(rng() * 19);
      if (i % 3 === 0) {
        q = `Add: ${a} + ${b} = ?`;
        ans = a + b;
      } else if (i % 3 === 1) {
        const hi = Math.max(a, b) + 10;
        const lo = Math.min(a, b);
        q = `Subtract: ${hi} - ${lo} = ?`;
        ans = hi - lo;
      } else {
        const x = 2 + Math.floor(rng() * 8);
        const y = 2 + Math.floor(rng() * 5);
        q = `Multiply: ${x} × ${y} = ?`;
        ans = x * y;
      }
    } else if (classNum <= 5) {
      if (i % 4 === 0) {
        const a = 120 + Math.floor(rng() * 400);
        const b = 45 + Math.floor(rng() * 250);
        q = `Find the sum: ${a} + ${b}`;
        ans = a + b;
        step = 10;
      } else if (i % 4 === 1) {
        const a = 12 + Math.floor(rng() * 18);
        const b = 4 + Math.floor(rng() * 9);
        q = `What is the product of ${a} × ${b}?`;
        ans = a * b;
        step = 4;
      } else if (i % 4 === 2) {
        const d = 3 + Math.floor(rng() * 9);
        const qVal = 6 + Math.floor(rng() * 15);
        q = `Divide: ${d * qVal} ÷ ${d} = ?`;
        ans = qVal;
      } else {
        const side = 4 + Math.floor(rng() * 16);
        q = `Find the perimeter of a square with side ${side} cm (in cm):`;
        ans = side * 4;
        step = 2;
      }
    } else if (classNum <= 8) {
      if (i % 4 === 0) {
        const x = 3 + Math.floor(rng() * 14);
        const k = 4 + Math.floor(rng() * 12);
        const c = 2 * x + k;
        q = `Solve for x: 2x + ${k} = ${c}`;
        ans = x;
      } else if (i % 4 === 1) {
        const pct = [10, 20, 25, 50][Math.floor(rng() * 4)];
        const base = (2 + Math.floor(rng() * 9)) * 20;
        q = `What is ${pct}% of ${base}?`;
        ans = Math.round((pct * base) / 100);
        step = 5;
      } else if (i % 4 === 2) {
        const n = 5 + Math.floor(rng() * 15);
        q = `Find the value of ${n}² (square of ${n}):`;
        ans = n * n;
        step = 5;
      } else {
        const l = 6 + Math.floor(rng() * 14);
        const w = 4 + Math.floor(rng() * 9);
        q = `Find the area of a rectangle of length ${l} cm and breadth ${w} cm (in cm²):`;
        ans = l * w;
        step = 4;
      }
    } else {
      // Classes 9 - 12 (Matric & CBSE)
      if (i % 4 === 0) {
        const r1 = 2 + Math.floor(rng() * 7);
        const r2 = 3 + Math.floor(rng() * 6);
        q = `If α and β are roots of x² - ${r1 + r2}x + ${r1 * r2} = 0, what is α + β?`;
        ans = r1 + r2;
      } else if (i % 4 === 1) {
        const a = 2 + Math.floor(rng() * 8);
        const d = 3 + Math.floor(rng() * 5);
        const n = 5 + Math.floor(rng() * 5);
        q = `Find the ${n}th term of the A.P.: ${a}, ${a + d}, ${a + 2 * d}, ...`;
        ans = a + (n - 1) * d;
        step = 2;
      } else if (i % 4 === 2) {
        const r = [7, 14][Math.floor(rng() * 2)];
        q = `Find the circumference of a circle with radius ${r} cm (take π = 22/7):`;
        ans = Math.round(2 * (22 / 7) * r);
        step = 4;
      } else {
        const x = 3 + Math.floor(rng() * 10);
        q = `If f(x) = 3x² - 2x + 5, find f(${x}):`;
        ans = 3 * x * x - 2 * x + 5;
        step = 6;
      }
    }

    const { options, answerIndex } = makeNumOptions(ans, rng, step);
    qs.push({ id: `M-${i + 1}`, question: `[${board} Class ${classNum}] ${q}`, options, answerIndex });
  }
  return qs;
}

const ENGLISH_BANK = {
  primary: [
    ['Choose the correct plural of "Child":', ['Childs', 'Children', 'Childes', 'Childrens'], 1],
    ['Fill in the blank: She ___ a good student.', ['are', 'is', 'am', 'were'], 1],
    ['Which word is a noun?', ['Run', 'Happy', 'School', 'Quickly'], 2],
    ['Choose the opposite of "Hot":', ['Warm', 'Cold', 'Bright', 'Fast'], 1],
    ['Fill in the blank with an article: I saw ___ elephant.', ['a', 'an', 'the', 'no article'], 1],
    ['Which is the correct spelling?', ['Beautifull', 'Beautiful', 'Beutiful', 'Beautyful'], 1],
    ['Identify the verb: "The dog barks loudly."', ['The', 'dog', 'barks', 'loudly'], 2],
    ['Choose the opposite of "Tall":', ['Short', 'Big', 'Long', 'Wide'], 0],
    ['Fill in the blank: They ___ playing cricket.', ['is', 'am', 'are', 'was'], 2],
    ['What is the past tense of "Go"?', ['Goed', 'Went', 'Going', 'Goes'], 1],
    ['Which word rhymes with "Star"?', ['Moon', 'Car', 'Sun', 'Tree'], 1],
    ['Choose the correct pronoun for "Rani":', ['He', 'It', 'She', 'They'], 2],
    ['Fill in the blank: The sun rises in the ___.', ['West', 'North', 'East', 'South'], 2],
    ['Choose the plural of "Leaf":', ['Leafs', 'Leaves', 'Leavs', 'Leafes'], 1],
    ['Which punctuation ends a question?', ['Full stop (.)', 'Comma (,)', 'Question mark (?)', 'Exclamation (!)'], 2],
    ['Choose the synonym of "Happy":', ['Sad', 'Joyful', 'Angry', 'Tired'], 1],
    ['Fill in the blank: An apple ___ day keeps the doctor away.', ['a', 'an', 'the', 'of'], 0],
    ['What is the past tense of "Eat"?', ['Eated', 'Ate', 'Eaten', 'Eating'], 1]
  ],
  middle: [
    ['Identify the adjective: "The brave soldier saved the village."', ['soldier', 'brave', 'saved', 'village'], 1],
    ['Choose the correct preposition: "The book is ___ the table."', ['in', 'on', 'at', 'of'], 1],
    ['Change to passive voice: "He wrote a letter."', ['A letter is written by him.', 'A letter was written by him.', 'A letter wrote him.', 'He was writing a letter.'], 1],
    ['Choose the antonym of "Ancient":', ['Old', 'Modern', 'Past', 'Historic'], 1],
    ['Fill in the blank: Neither Ravi nor his friends ___ present.', ['was', 'is', 'were', 'has'], 2],
    ['Identify the adverb: "She spoke politely to the teacher."', ['spoke', 'politely', 'teacher', 'to'], 1],
    ['Choose the synonym of "Diligent":', ['Lazy', 'Hardworking', 'Careless', 'Weak'], 1],
    ['Which tense is used in "I have completed my homework"?', ['Simple Past', 'Present Perfect', 'Past Continuous', 'Future Simple'], 1],
    ['Fill in the blank: He is afraid ___ dogs.', ['from', 'of', 'with', 'to'], 1],
    ['Choose the correct comparative form of "Good":', ['Gooder', 'More good', 'Better', 'Best'], 2],
    ['Identify the conjunction: "I wanted to go, but it rained."', ['wanted', 'to', 'but', 'it'], 2],
    ['Choose the plural of "Phenomenon":', ['Phenomenons', 'Phenomena', 'Phenomenas', 'Phenomeni'], 1],
    ['Fill in the blank: The train ___ before we reached the station.', ['left', 'had left', 'leaves', 'will leave'], 1],
    ['What is the noun form of "Decide"?', ['Decisive', 'Decision', 'Decidedly', 'Deciding'], 1],
    ['Choose the correct spelling:', ['Accomodation', 'Accommodation', 'Acommodation', 'Accomoddation'], 1],
    ['Fill in the blank: She has been studying ___ morning.', ['for', 'since', 'from', 'by'], 1],
    ['Identify the figure of speech: "The classroom was a zoo."', ['Simile', 'Metaphor', 'Alliteration', 'Oxymoron'], 1],
    ['Choose the synonym of "Benevolent":', ['Cruel', 'Kind', 'Selfish', 'Rude'], 1]
  ],
  senior: [
    ['Identify the figure of speech: "As brave as a lion."', ['Metaphor', 'Simile', 'Personification', 'Irony'], 1],
    ['Choose the correct passive form: "They are building a bridge."', ['A bridge is built by them.', 'A bridge is being built by them.', 'A bridge was built by them.', 'A bridge has been built.'], 1],
    ['Choose the antonym of "Ephemeral":', ['Temporary', 'Permanent', 'Brief', 'Fleeting'], 1],
    ['Fill in the blank: Had I known, I ___ helped you.', ['will have', 'would have', 'would', 'had'], 1],
    ['Identify the clause type: "I know that he is honest."', ['Adjective Clause', 'Noun Clause', 'Adverb Clause', 'Relative Clause'], 1],
    ['Choose the synonym of "Ubiquitous":', ['Rare', 'Omnipresent', 'Hidden', 'Unique'], 1],
    ['Correct the error: "One of my friend is a doctor."', ['One of my friends is a doctor.', 'One of my friend are a doctor.', 'One of my friends are a doctor.', 'No error'], 0],
    ['Choose the indirect speech: He said, "I am busy."', ['He said that he is busy.', 'He said that he was busy.', 'He told he was busy.', 'He says he was busy.'], 1],
    ['Which word means "a person who loves books"?', ['Bibliophile', 'Philanthropist', 'Misogynist', 'Polyglot'], 0],
    ['Fill in the blank: Scarcely had he arrived ___ the phone rang.', ['than', 'when', 'then', 'while'], 1],
    ['Identify the poetic device: "Peter Piper picked a peck..."', ['Simile', 'Alliteration', 'Metaphor', 'Assonance'], 1],
    ['Choose the antonym of "Pragmatic":', ['Practical', 'Idealistic', 'Realistic', 'Logical'], 1],
    ['Fill in the blank: The committee ___ divided in its opinion.', ['is', 'are', 'were', 'have'], 1],
    ['What does the idiom "burn the midnight oil" mean?', ['Waste fuel', 'Work late into the night', 'Start a fire', 'Sleep early'], 1],
    ['Choose the correct spelling:', ['Conscientious', 'Consciencious', 'Consientious', 'Conscientous'], 0],
    ['Identify the gerund: "Swimming is good exercise."', ['is', 'good', 'Swimming', 'exercise'], 2],
    ['Choose the synonym of "Eloquent":', ['Silent', 'Articulate', 'Awkward', 'Hesitant'], 1]
  ]
};

const SCIENCE_BANK = {
  primary: [
    ['Which part of the plant makes food using sunlight?', ['Root', 'Stem', 'Leaf', 'Flower'], 2],
    ['How many sense organs do humans have?', ['3', '4', '5', '6'], 2],
    ['Which gas do we breathe in to stay alive?', ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'], 1],
    ['Water freezes into ice at:', ['100°C', '50°C', '0°C', '10°C'], 2],
    ['Which planet is closest to the Sun?', ['Earth', 'Venus', 'Mercury', 'Mars'], 2],
    ['Animals that eat only plants are called:', ['Carnivores', 'Herbivores', 'Omnivores', 'Parasites'], 1],
    ['Which vitamin do we get from morning sunlight?', ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin B'], 2],
    ['What is the largest organ of the human body?', ['Heart', 'Liver', 'Skin', 'Brain'], 2],
    ['Which gas do plants absorb during photosynthesis?', ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'], 1],
    ['What is the main source of energy on Earth?', ['Moon', 'Sun', 'Wind', 'Coal'], 1],
    ['How many bones are in an adult human body?', ['106', '206', '306', '156'], 1],
    ['Which liquid metal is used in thermometers?', ['Iron', 'Mercury', 'Copper', 'Silver'], 1],
    ['Birds breathe through their:', ['Gills', 'Lungs', 'Skin', 'Fins'], 1],
    ['Which of these is a solid?', ['Milk', 'Air', 'Wood', 'Steam'], 2],
    ['The process of water changing into vapour is called:', ['Condensation', 'Evaporation', 'Freezing', 'Melting'], 1],
    ['Which organ pumps blood throughout the body?', ['Lungs', 'Kidney', 'Heart', 'Stomach'], 2]
  ],
  middle: [
    ['What is the SI unit of force?', ['Joule', 'Watt', 'Newton', 'Pascal'], 2],
    ['Which organelle is called the powerhouse of the cell?', ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'], 1],
    ['What is the chemical formula of water?', ['CO₂', 'H₂O', 'NaCl', 'O₂'], 1],
    ['Which blood cells help fight infections?', ['RBC', 'WBC', 'Platelets', 'Plasma'], 1],
    ['Acids turn blue litmus paper into:', ['Green', 'Yellow', 'Red', 'White'], 2],
    ['What is the speed of light in vacuum?', ['3 × 10⁸ m/s', '3 × 10⁶ m/s', '340 m/s', '1500 m/s'], 0],
    ['Which gas makes up about 78% of Earth’s atmosphere?', ['Oxygen', 'Nitrogen', 'Argon', 'Carbon dioxide'], 1],
    ['The SI unit of electric current is:', ['Volt', 'Ohm', 'Ampere', 'Watt'], 2],
    ['Which mirror is used as a rear-view mirror in vehicles?', ['Concave', 'Convex', 'Plane', 'Cylindrical'], 1],
    ['Which metal is the best conductor of electricity?', ['Iron', 'Silver', 'Lead', 'Zinc'], 1],
    ['Photosynthesis takes place in which pigment?', ['Haemoglobin', 'Chlorophyll', 'Melanin', 'Keratin'], 1],
    ['Sound cannot travel through:', ['Solids', 'Liquids', 'Gases', 'Vacuum'], 3],
    ['What is the pH value of pure neutral water?', ['0', '5', '7', '14'], 2],
    ['Which planet is known as the Red Planet?', ['Jupiter', 'Mars', 'Saturn', 'Venus'], 1],
    ['The hardest naturally occurring substance is:', ['Iron', 'Quartz', 'Diamond', 'Gold'], 2],
    ['Boiling point of pure water at sea level is:', ['90°C', '100°C', '110°C', '80°C'], 1]
  ],
  senior: [
    ['What is Ohm’s Law?', ['V = I/R', 'V = IR', 'I = VR', 'R = VI'], 1],
    ['What is the atomic number of Carbon?', ['4', '6', '8', '12'], 1],
    ['Which lens is used to correct Myopia (short-sightedness)?', ['Convex lens', 'Concave lens', 'Bifocal lens', 'Cylindrical lens'], 1],
    ['Which gas is evolved when an acid reacts with a metal?', ['Oxygen', 'Nitrogen', 'Hydrogen', 'Chlorine'], 2],
    ['What is the SI unit of electrical resistance?', ['Volt', 'Ampere', 'Ohm', 'Coulomb'], 2],
    ['Where does aerobic respiration primarily occur in a cell?', ['Cytoplasm', 'Mitochondria', 'Chloroplast', 'Vacuole'], 1],
    ['What is the chemical formula of Baking Soda?', ['Na₂CO₃', 'NaHCO₃', 'NaCl', 'CaCO₃'], 1],
    ['Newton’s Second Law gives the formula:', ['F = m/a', 'F = ma', 'F = mv', 'F = mgh'], 1],
    ['Which element has the chemical symbol "Fe"?', ['Fluorine', 'Iron', 'Fermium', 'Lead'], 1],
    ['Which hormone regulates blood sugar levels?', ['Adrenaline', 'Thyroxine', 'Insulin', 'Estrogen'], 2],
    ['Refractive index of a medium is defined as:', ['c / v', 'v / c', 'c × v', '1 / c'], 0],
    ['Which acid is present in vinegar?', ['Citric acid', 'Acetic acid', 'Lactic acid', 'Formic acid'], 1],
    ['What is the universal donor blood group?', ['AB+', 'O-', 'A+', 'B-'], 1],
    ['SI unit of power of a lens is:', ['Watt', 'Dioptre', 'Joule', 'Candela'], 1],
    ['Which noble gas is used in electric bulbs?', ['Helium', 'Argon', 'Neon', 'Radon'], 1],
    ['Chromosomes are made up of DNA and:', ['Lipids', 'Proteins (Histones)', 'Carbohydrates', 'Vitamins'], 1]
  ]
};

const SOCIAL_BANK = {
  matric: [
    ['Who is known as the Father of the Indian Constitution?', ['Mahatma Gandhi', 'Dr. B.R. Ambedkar', 'Jawaharlal Nehru', 'Sardar Patel'], 1],
    ['Which river is known as the lifeline of Tamil Nadu?', ['Vaigai', 'Kaveri', 'Palar', 'Thamirabarani'], 1],
    ['Who wrote "Thirukkural"?', ['Bharathiyar', 'Thiruvalluvar', 'Avvaiyar', 'Kambar'], 1],
    ['In which year did India gain independence?', ['1945', '1947', '1950', '1952'], 1],
    ['Which is the capital city of Tamil Nadu?', ['Madurai', 'Coimbatore', 'Chennai', 'Trichy'], 2],
    ['Who founded the Indian National Army (INA) reorganization?', ['Subhas Chandra Bose', 'Bhagat Singh', 'Tilak', 'Lajpat Rai'], 0],
    ['Which Chola king built the Brihadeeswarar Temple at Thanjavur?', ['Rajendra Chola', 'Raja Raja Chola I', 'Karikala Chola', 'Kulothunga'], 1],
    ['What is the minimum age to vote in India?', ['16 years', '18 years', '21 years', '25 years'], 1],
    ['Which mountain range separates North and South India?', ['Himalayas', 'Vindhyas', 'Aravalli', 'Nilgiris'], 1],
    ['Who is the head of the State Government in India?', ['Governor', 'Chief Minister', 'Prime Minister', 'Speaker'], 1],
    ['Where is Fort St. George located?', ['Vellore', 'Chennai', 'Madurai', 'Salem'], 1],
    ['Which crop is Tamil Nadu’s Cauvery delta famous for?', ['Wheat', 'Paddy (Rice)', 'Apple', 'Coffee'], 1],
    ['Which latitude passes through the middle of India?', ['Equator', 'Tropic of Cancer', 'Tropic of Capricorn', 'Arctic Circle'], 1],
    ['How many Lok Sabha constituencies are there in Tamil Nadu?', ['25', '39', '42', '54'], 1],
    ['Which Indian freedom fighter from Tamil Nadu was called "Kappalottiya Thamizhan"?', ['V.O. Chidambaram Pillai', 'Kamaraj', 'Bharathiyar', 'Rajaji'], 0],
    ['Which is the highest peak in Tamil Nadu?', ['Doddabetta', 'Anamudi', 'Mahendragiri', 'Shervaroy'], 0]
  ],
  cbse: [
    ['Which article of the Indian Constitution abolishes Untouchability?', ['Article 14', 'Article 17', 'Article 19', 'Article 21'], 1],
    ['Who led the Dandi Salt March in 1930?', ['Jawaharlal Nehru', 'Mahatma Gandhi', 'Subhas Chandra Bose', 'Sardar Patel'], 1],
    ['Which is the longest river in Peninsular India?', ['Krishna', 'Godavari', 'Kaveri', 'Narmada'], 1],
    ['Which sector is also known as the Service Sector?', ['Primary', 'Secondary', 'Tertiary', 'Quaternary'], 2],
    ['In which year was the Indian Constitution adopted?', ['1947', '1949', '1950', '1952'], 1],
    ['Which soil is best suited for growing cotton?', ['Alluvial soil', 'Black soil (Regur)', 'Red soil', 'Laterite soil'], 1],
    ['Who is the Supreme Commander of the Indian Armed Forces?', ['Prime Minister', 'Defence Minister', 'President of India', 'Chief Justice'], 2],
    ['What is the capital of India’s Andaman & Nicobar Islands?', ['Kavaratti', 'Port Blair', 'Panaji', 'Puducherry'], 1],
    ['Which movement was launched in 1942?', ['Non-Cooperation', 'Civil Disobedience', 'Quit India Movement', 'Swadeshi'], 2],
    ['What does GDP stand for?', ['Gross Domestic Product', 'General Data Policy', 'Global Development Plan', 'Gross Debt Percent'], 0],
    ['Which Himalayan range contains Mount Everest?', ['Himadri (Greater Himalayas)', 'Himachal', 'Shiwalik', 'Purvanchal'], 0],
    ['Who was the first President of India?', ['Dr. Rajendra Prasad', 'Dr. S. Radhakrishnan', 'Jawaharlal Nehru', 'C. Rajagopalachari'], 0],
    ['Which organization issues currency notes in India?', ['SBI', 'NABARD', 'Reserve Bank of India (RBI)', 'SEBI'], 2],
    ['The Tropic of Cancer passes through how many Indian states?', ['6', '7', '8', '9'], 2],
    ['What is the term of a Lok Sabha member?', ['4 years', '5 years', '6 years', '3 years'], 1],
    ['Which latitude divides India into nearly two equal halves?', ['Equator', 'Tropic of Cancer', 'Prime Meridian', 'Tropic of Capricorn'], 1]
  ]
};

function pick15FromBank(items, rng, prefix, label) {
  const picked = shuffleWithRng(items, rng).slice(0, 15);
  return picked.map((row, idx) => ({
    id: `${prefix}-${idx + 1}`,
    question: `[${label}] ${row[0]}`,
    options: row[1],
    answerIndex: row[2]
  }));
}

function getDailyAssignmentForStudent(student, dateStr = getTodayIST()) {
  const classNum = parseClassNumber(student?.grade);
  const board = student?.board === 'CBSE' ? 'CBSE' : 'Matric';
  const tier = classNum <= 5 ? 'primary' : classNum <= 8 ? 'middle' : 'senior';
  const label = `${board} • Class ${classNum}`;

  const subjects = ['Mathematics', 'English', classNum <= 5 ? 'EVS & Science' : 'Science'];
  if (classNum >= 6) subjects.push('Social Science');

  const assignmentSubjects = subjects.map((subjectName) => {
    const rng = makeRng(`${dateStr}|${board}|${tier}|${subjectName}`);
    let questions = [];
    if (subjectName === 'Mathematics') {
      questions = generateMathQuestions(classNum, board, rng);
    } else if (subjectName === 'English') {
      questions = pick15FromBank(ENGLISH_BANK[tier], rng, 'E', label);
    } else if (subjectName === 'EVS & Science' || subjectName === 'Science') {
      questions = pick15FromBank(SCIENCE_BANK[tier], rng, 'S', label);
    } else {
      const bank = board === 'CBSE' ? SOCIAL_BANK.cbse : SOCIAL_BANK.matric;
      questions = pick15FromBank(bank, rng, 'SS', label);
    }
    return {
      subject: subjectName,
      maxMarks: 15,
      questions
    };
  });

  return {
    date: dateStr,
    board,
    classNum,
    syllabus: board === 'CBSE' ? 'CBSE / NCERT Syllabus' : 'Tamil Nadu Matric / Samacheer Kalvi Syllabus',
    subjects: assignmentSubjects
  };
}

module.exports = {
  getTodayIST,
  getDailyAssignmentForStudent
};
