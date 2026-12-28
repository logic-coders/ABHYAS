/* ─── BPSC TRE – Music (संगीत): Official Syllabus Matrix, Weightage & Historical Analysis ─── */

export type TreMusicDifficulty = 'easy' | 'medium' | 'hard' | 'advanced';

export type TreMusicCategory =
  | 'conceptual'
  | 'historical'
  | 'technical'
  | 'analytical'
  | 'application';

export type TreMusicUnitCode =
  | 'MUSIC_THEORY'
  | 'RAGA_THAAT'
  | 'TALA_LAYA'
  | 'GRANTHAS_HISTORY'
  | 'GHARANAS_FORMS'
  | 'MAESTROS_BIO'
  | 'INSTRUMENTS_NOTATION'
  | 'CARNATIC_COMPARATIVE'
  | 'BIHAR_FOLK'
  | 'AESTHETICS_PEDAGOGY';

export interface TreMusicUnitDefinition {
  code: TreMusicUnitCode;
  order: number;
  name: string;
  nameHi: string;
  shortName: string;
  dailyQuota: number; // EXACT sum across 10 units = 80 questions
  historicalWeightRange: string; // Honest estimated range from TRE 2.0/3.0 reviews (NOT fabricated exact counts)
  sourceConfidence: 'Official Syllabus + Review Trend' | 'Official Syllabus (Moderate Review Data)' | 'BSEB STET / Official Syllabus Extension';
  recommendedCategories: TreMusicCategory[];
  pyqHotspots: string[];
  subtopics: string[]; // Rotated deterministically day-by-day for complete syllabus coverage
  terminology: string[];
  academicReferences: string[];
}

export const TRE_MUSIC_DIFFICULTY_LEVELS: {
  key: TreMusicDifficulty;
  label: string;
  labelHi: string;
  description: string;
}[] = [
  { key: 'easy', label: 'Easy', labelHi: 'सरल', description: 'Fundamental concepts, core definitions & standard NCERT/textbook recall.' },
  { key: 'medium', label: 'Moderate', labelHi: 'मध्यम', description: 'Actual BPSC TRE 2.0 / 3.0 examination standard (TGT 9–10 / PGT 11–12).' },
  { key: 'hard', label: 'Difficult', labelHi: 'कठिन', description: 'Conceptual, statement-based & comparative analysis requiring deeper mastery.' },
  { key: 'advanced', label: 'Advanced', labelHi: 'उच्चस्तरीय', description: 'Slightly above historical BPSC average — edge cases & subtle distinctions strictly inside syllabus.' },
];

export const TRE_MUSIC_CATEGORIES: { key: TreMusicCategory; label: string; labelHi: string }[] = [
  { key: 'conceptual', label: 'Conceptual', labelHi: 'अवधारणात्मक' },
  { key: 'historical', label: 'Historical', labelHi: 'ऐतिहासिक' },
  { key: 'technical', label: 'Technical Theory', labelHi: 'तकनीकी सिद्धांत' },
  { key: 'analytical', label: 'Analytical / Comparative', labelHi: 'विश्लेषणात्मक' },
  { key: 'application', label: 'Application / Practical', labelHi: 'व्यावहारिक / अनुप्रयोग' },
];

/**
 * 10 Official Syllabus Units covering BPSC TRE TGT (9–10), PGT (11–12), & Bihar STET Music Paper 2.
 * Daily quotas sum to EXACTLY 80 questions (12+14+12+10+8+7+6+4+4+3 = 80).
 */
export const TRE_MUSIC_UNITS: TreMusicUnitDefinition[] = [
  {
    code: 'MUSIC_THEORY',
    order: 1,
    name: 'Sangeet Shastra & Basic Acoustics',
    nameHi: 'संगीत शास्त्र एवं ध्वनि सिद्धांत',
    shortName: 'Theory & Acoustics',
    dailyQuota: 12,
    historicalWeightRange: '14–16% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['conceptual', 'technical', 'analytical'],
    pyqHotspots: ['22 Shrutis placement (Bharata vs Bhatkhande)', 'Ahata vs Anahata Naad', 'Shadja & Madhyam Grama', 'Moorchhana & Jati 10 Lakshanas'],
    subtopics: [
      'Naad: Ahata & Anahata, Pitch (Taarta), Intensity (Tivrata), Timbre (Jati)',
      '22 Shrutis & Shruti-Swara Vibhajan (Ancient 4-3-2-4-4-3-2 vs Modern Bhatkhande)',
      'Swaras: Shuddha, Komal, Tivra, Chal & Achal Swaras, 12-tone octave & Saptak (Mandra, Madhya, Taar)',
      'Grama (Shadja, Madhyam, Gandhar) & Moorchhana (7 per Grama, 14/21 system)',
      'Ancient Jati Gayan: 7 Shuddha + 11 Vikrit Jatis & 10 Jati Lakshanas (Graha, Amsa, Nyasa, Apanyasa)',
      'Alankar, Palta, Varna (Sthayi, Arohi, Avarohi, Sanchari), Meend, Kan, Khatka, Murki, Gamak',
    ],
    terminology: ['नाद', 'श्रुति', 'स्वर', 'सप्तक', 'ग्राम', 'मूर्च्छना', 'वर्ण', 'अलंकार', 'गमक', 'मींड'],
    academicReferences: ['Natyashastra (Bharata)', 'Sangeet Ratnakara (Sharangadeva)', 'Kramik Pustak Malika (Bhatkhande)'],
  },
  {
    code: 'RAGA_THAAT',
    order: 2,
    name: 'Raga Vigyan & Thaat Classification',
    nameHi: 'राग विज्ञान एवं थाट वर्गीकरण',
    shortName: 'Ragas & Thaats',
    dailyQuota: 14,
    historicalWeightRange: '16–18% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['technical', 'analytical', 'application'],
    pyqHotspots: ['10 Thaats of Bhatkhande & Ashraya Ragas', 'Vadi-Samvadi & Jati identification', 'Sandhiprakash & Time Theory (Samay Siddhanta)', 'Samprakriti (allied) raga pairs'],
    subtopics: [
      'Bhatkhande’s 10 Thaats (Bilawal, Kalyan, Khamaj, Bhairav, Bhairavi, Asavari, Todi, Poorvi, Marwa, Kafi) & Ashraya Ragas',
      'Raga Classification: Gram-Raga, Raga-Ragini (4 matas), Mela-Raga, Ragaanga Paddhati (Narayan Moreshwar Khare)',
      'Technical anatomy: Aroha, Avaroha, Pakad, Chalan, Jati (9 combinations: Audav/Shadav/Sampurna), Vadi, Samvadi, Anuvadi, Vivadi',
      'Time Theory (Samay Siddhanta): Sandhiprakash Ragas, Re-Dha Komal vs Ga-Ni Komal vs Shuddha, Adhvadarshak Madhyam',
      'Core Prescribed Ragas I: Yaman, Bhairav, Bhairavi, Bageshri, Bhimpalasi, Bihag, Desh, Kafi, Khamaj, Bhupali',
      'Core/PGT Prescribed Ragas II: Darbari Kanada, Malkauns, Jaunpuri, Miyan Malhar, Puriya Dhanashri, Shree, Hamir, Kedar, Chhayanat, Shankara, Gaud Sarang, Bahar, Shuddh Kalyan, Deshi',
      'Samprakriti (similar) ragas & Parmel Praveshak Ragas (distinguishing swara phrases & nyasa)',
    ],
    terminology: ['थाट', 'आश्रय राग', 'वादी-संवादी', 'संधिप्रकाश राग', 'परमेल प्रवेशक', 'समप्रकृति राग', 'रागांग'],
    academicReferences: ['Hindustani Sangeet Paddhati (Bhatkhande)', 'NCERT Class 11–12 Hindustani Music'],
  },
  {
    code: 'TALA_LAYA',
    order: 3,
    name: 'Tala Vigyan & Layakari',
    nameHi: 'ताल विज्ञान एवं लयकारी',
    shortName: 'Talas & Layakari',
    dailyQuota: 12,
    historicalWeightRange: '13–15% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['technical', 'application', 'analytical'],
    pyqHotspots: ['Matra, Vibhag, Tali & Khali positions', 'Teental, Ektaal, Chautaal, Jhaptal, Dhamar, Rupak, Sultaal', '10 Prans of Tala', 'Dugun, Tigun, Chaugun, Kuad, Biad calculations'],
    subtopics: [
      'Fundamental terms: Matra, Laya (Vilambit, Madhya, Drut), Vibhag, Sam, Tali, Khali, Avartan, Theka, Tihai, Tukda, Chakradhar',
      '10 Prans of Tala: Kaal, Marga, Kriya, Anga, Graha (Sama, Atita, Anagata), Jati, Kala, Laya, Yati, Prastara',
      'Chaturasra & Common Talas: Teental (16), Tilwada (16), Keherwa (8), Dadra (6), Ektaal (12), Chautaal (12)',
      'Asymmetric / Classical Talas: Jhaptal (10), Sultaal (10), Rupak (7), Tivra (7), Dhamar (14), Ada-Chautaal (14), Jhumra (14), Deepchandi (14), Pancham Sawari (15)',
      'Layakari arithmetic: Dugun (2×), Tigun (3×), Chaugun (4×), Aad (3/2), Kuad (5/4), Biad (7/4) & Avartan start calculation',
      'Pakhawaj vs Tabla Talas (Khula vs Band Bols) & Comparative rhythmic structures',
    ],
    terminology: ['मात्रा', 'विभाग', 'सम', 'ताली', 'खाली', 'आवर्तन', 'ताल के दस प्राण', 'कुआड़', 'आड़', 'बियाड़'],
    academicReferences: ['Taal Shastra & Bhatkhande Taal System', 'Sangeet Visharad (Vasant)'],
  },
  {
    code: 'GRANTHAS_HISTORY',
    order: 4,
    name: 'Ancient Treatises & History of Indian Music',
    nameHi: 'प्राचीन ग्रंथ एवं भारतीय संगीत का इतिहास',
    shortName: 'Granthas & History',
    dailyQuota: 10,
    historicalWeightRange: '12–14% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['historical', 'conceptual', 'analytical'],
    pyqHotspots: ['Natyashastra chapters & Bharata’s contributions', 'Brihaddeshi first definition of Raga', 'Sangeet Ratnakara 7 Adhyayas (Saptadhyayi)', 'Sangeet Parijat Veena-wire length'],
    subtopics: [
      'Vedic Music: Samaveda, Samgana, Archik-Gathik-Samik, Vedic Swaras (Krushṭa to Atiswarya), Stobha, Yama',
      'Natyashastra (Bharata Muni): 36 chapters, Ch. 28–33 musicology, 4 Atodya classes, Sarana Chatushtayi',
      'Brihaddeshi (Matanga Muni, ~8th–9th c.): Deshi vs Margi Sangeet, first formal definition of Raga, Kinnari Veena',
      'Sangeet Ratnakara (Sharangadeva, 13th c.): Saptadhyayi (7 chapters), 264 Ragas, Prabandha, Ahata/Anahata',
      'Medieval Texts: Naradiya Siksha, Swaramela Kalanidhi (Ramamatya), Chaturdandi Prakashika (Venkatamakhin), Ragatarangini (Lochana), Sangeet Parijat (Ahobal — 12 swaras on 36-inch Veena)',
      'Modern Period & Institutional History: Bhatkhande conferences (1916–25), Marris College (Bhatkhande University), Gandharva Mahavidyalaya (1901)',
    ],
    terminology: ['सामगान', 'नाट्यशास्त्र', 'बृहद्देशी', 'सप्ताध्यायी', 'सारणा चतुष्टयी', 'देशी-मार्गी संगीत', 'चतुर्दण्डी प्रकाशिका'],
    academicReferences: ['Natyashastra (Bharata Muni)', 'Sangeet Ratnakara (Sharangadeva)', 'Brihaddeshi (Matanga)'],
  },
  {
    code: 'GHARANAS_FORMS',
    order: 5,
    name: 'Gharanas & Compositional Forms',
    nameHi: 'घराना परंपरा एवं गायन शैलियाँ',
    shortName: 'Gharanas & Forms',
    dailyQuota: 8,
    historicalWeightRange: '10–12% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['historical', 'conceptual', 'analytical'],
    pyqHotspots: ['Founders & stylistic hallmarks of vocal gharanas', '4 Vanis of Dhrupad (Gaurhar, Dagar, Khandar, Nauhar)', 'Nibaddha vs Anibaddha Gaan', 'Tabla & Instrumental Gharanas'],
    subtopics: [
      'Major Vocal Gharanas: Gwalior, Agra, Kirana, Patiala, Jaipur-Atrauli, Rampur-Sahaswan, Mewati, Indore, Banaras',
      'Dhrupad & Dhamar traditions: 4 Vanis (Gaurhar, Khandar, Dagar, Nauhar), Nom-Tom Alap, Sthayi-Antara-Sanchari-Abhog',
      'Khayal (Bada/Chhota), Thumri (Purab & Punjab ang), Tappa (Shori Miyan), Tarana, Dadra, Hori, Chaturang, Trivat, Sargam Geet',
      'Nibaddha vs Anibaddha Gaan, Prabandha (Dhatus & 6 Angas), Alap (Ragalap & Rupakalap)',
      'Instrumental & Tabla Gharanas: Senia, Maihar, Imdadkhani (Etawah); Delhi, Ajrada, Lucknow, Farrukhabad, Banaras, Punjab',
    ],
    terminology: ['निबद्ध-अनिबद्ध गान', 'चार वाणियाँ', 'ध्रुपद', 'धमार', 'ख्याल', 'ठुमरी', 'टप्पा', 'प्रबंध'],
    academicReferences: ['Bharatiya Sangeet ke Gharane', 'Kramik Pustak Malika'],
  },
  {
    code: 'MAESTROS_BIO',
    order: 6,
    name: 'Eminent Musicians, Musicologists & Contributions',
    nameHi: 'प्रमुख संगीतज्ञ, विद्वान एवं योगदान',
    shortName: 'Maestros & Bios',
    dailyQuota: 7,
    historicalWeightRange: '8–10% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['historical', 'conceptual'],
    pyqHotspots: ['Bhatkhande & Paluskar works', 'Tansen, Amir Khusrau & Sadarang-Adarang', 'Omkarnath Thakur, Alauddin Khan & Bihar maestro Ram Chatur Mallick', 'Bharat Ratna & Padma musicians'],
    subtopics: [
      'Medieval Pioneers: Amir Khusrau, Swami Haridas, Mian Tansen (creations & court), Baiju Bawra, Sadarang & Adarang, Shori Miyan',
      'Modern Architects: Pt. Vishnu Narayan Bhatkhande (Chatur Pandita), Pt. Vishnu Digambar Paluskar, Raja Bhaiya Poonchwale, Krishna Rao Shankar Pandit',
      'STET/PGT Prescribed Biographies: Pt. Omkarnath Thakur (Sangeetanjali), Ustad Alauddin Khan (Maihar), Pt. Ram Chatur Mallick (Darbhanga Dhrupad)',
      'Instrument Legends & Awardees: Pt. Ravi Shankar, Ustad Bismillah Khan (Dumraon, Bihar), Ustad Vilayat Khan, Ustad Ali Akbar Khan, Ustad Zakir Hussain, Lata Mangeshkar, M.S. Subbulakshmi, Pt. Bhimsen Joshi',
    ],
    terminology: ['चतुर पंडित', 'सदारंग-अदारंग', 'संगीतांजलि', 'दरभंगा घराना', 'भारतरत्न संगीतज्ञ'],
    academicReferences: ['Hamare Sangeet Ratna', 'Bihar STET Paper 2 Music Unit 11–12'],
  },
  {
    code: 'INSTRUMENTS_NOTATION',
    order: 7,
    name: 'Vadyavarga (Instruments) & Notation Systems',
    nameHi: 'वाद्य वर्गीकरण एवं स्वरलिपि पद्धतियाँ',
    shortName: 'Instruments & Notation',
    dailyQuota: 6,
    historicalWeightRange: '7–9% (Review Est.)',
    sourceConfidence: 'Official Syllabus (Moderate Review Data)',
    recommendedCategories: ['technical', 'application', 'analytical'],
    pyqHotspots: ['4-fold classification (Tat, Sushir, Avanaddha, Ghana)', 'Bhatkhande vs Paluskar symbols (Komal, Tivra, Sam, Khali, Meend)', 'Western staff notation basics (Treble/Bass, Harmony vs Melody)'],
    subtopics: [
      '4-fold Bharata classification: Tat (plucked/bowed), Sushir (wind), Avanaddha (membranophone), Ghana (idiophone) & acoustic principles',
      'Instrument anatomy & tuning: Tanpura (4/5/6 wires, Jawari), Sitar (Taraf/Parda), Sarod, Violin, Bansuri, Shehnai, Tabla, Pakhawaj',
      'Vrinda Vadana (Orchestra) concepts & traditional ensemble roles',
      'Bhatkhande vs Vishnu Digambar Paluskar Swaralipi symbols side-by-side comparison (Swara, Saptak, Meend, Sam, Khali, Tali, Avagraha)',
      'Western Music Basics: Staff (5 lines), Treble/Bass clef, C-D-E-F-G-A-B equivalents, Major/Minor scale, Melody vs Harmony',
    ],
    terminology: ['तत', 'सुषिर', 'अवनद्ध', 'घन', 'वृंदवादन', 'जवारी', 'स्वरलिपि', 'स्टाफ नोटेशन'],
    academicReferences: ['Natyashastra Ch. 28', 'Bihar STET Paper 2 Unit 9–10 & 15'],
  },
  {
    code: 'CARNATIC_COMPARATIVE',
    order: 8,
    name: 'Carnatic Music & Comparative Study',
    nameHi: 'कर्नाटक संगीत एवं तुलनात्मक अध्ययन',
    shortName: 'Carnatic System',
    dailyQuota: 4,
    historicalWeightRange: '5–6% (Review Est.)',
    sourceConfidence: 'Official Syllabus (Moderate Review Data)',
    recommendedCategories: ['analytical', 'technical', 'conceptual'],
    pyqHotspots: ['72 Melakarta system (Venkatamakhin & Katapayadi)', '12/16 Swarasthanas Hindustani vs Carnatic names', '7 Suladi Talas & 5 Jatis = 35 Talas', 'Kriti, Varnam, Tillana, Trinity'],
    subtopics: [
      '72 Melakarta Scheme (Venkatamakhin): 12 Chakras, Shuddha vs Prati Madhyama, Katapayadi Sankhya formula',
      'Comparative Swara nomenclature: Shuddha/Chatushruti/Shatshruti Rishabha & Sadharana/Antara Gandhara equivalents in Hindustani',
      'Suladi Sapta Talas (Dhruva, Matya, Rupaka, Jhampa, Triputa, Ata, Eka) & 5 Jatis (35 Tala scheme, Adi Tala = Chatusra Triputa)',
      'Carnatic Forms & Trinity: Varnam, Kriti, Padam, Javali, Tillana, RTP; Tyagaraja, Muthuswami Dikshitar, Syama Sastri; 10/15 Gamakas',
    ],
    terminology: ['मेलकर्ता', 'कटपयादि सूत्र', 'सूलदि सप्त ताल', 'आदि ताल', 'चक्र', 'वर्णम्', 'कृति', 'त्रिमूर्ति'],
    academicReferences: ['Chaturdandi Prakashika', 'South Indian Music (Prof. P. Sambamoorthy)'],
  },
  {
    code: 'BIHAR_FOLK',
    order: 9,
    name: 'Bihar Special Music & Indian Folk Traditions',
    nameHi: 'बिहार का लोक संगीत एवं भारतीय लोक परंपरा',
    shortName: 'Bihar & Folk',
    dailyQuota: 4,
    historicalWeightRange: '5–6% (Review Est.)',
    sourceConfidence: 'Official Syllabus + Review Trend',
    recommendedCategories: ['historical', 'conceptual', 'application'],
    pyqHotspots: ['Bihar folk songs: Sohar, Vivah, Kajari, Chaiti, Purbi, Jat-Jatin, Phag, Sama-Chakeva, Jhumar', 'Mithila, Magadh, Bhojpuri, Angika heritage', 'Pan-India folk genres (Baul, Lavani, Pandavani, Bihu, Garba, Maand)'],
    subtopics: [
      'Bihar lifecycle & seasonal songs: Sohar (birth), Vivah/Sumangali, Kajari (monsoon), Chaiti (Chaitra/spring), Phag/Hori, Barahmasa, Nirgun',
      'Regional streams of Bihar: Purbi (Bhojpuri), Maithili Nachari/Maheshvani (Vidyapati), Jat-Jatin, Sama-Chakeva, Jhijhiya, Kajri, Domkach',
      'Bihar classical centres & icons: Darbhanga Dhrupad (Mallick family), Bettiah Dhrupad, Gaya Thumri/Tabla, Dumraon (Bismillah Khan), Bhikhari Thakur, Sharda Sinha, Vidyapati',
      'Major Indian Folk Forms & States: Baul (Bengal), Pandavani (Chhattisgarh), Lavani/Powada (Maharashtra), Maand (Rajasthan), Bihu (Assam), Bhangra/Tappa (Punjab), Garba (Gujarat), Nautanki/Rasiya (UP)',
    ],
    terminology: ['सोहर', 'चैती', 'कजरी', 'पूर्वी', 'नचारी', 'जट-जटिन', 'सामा-चकेवा', 'झिझिया'],
    academicReferences: ['Bihar Lokgeet & Culture Archives', 'NCERT Heritage & BPSC GS/Music reviews'],
  },
  {
    code: 'AESTHETICS_PEDAGOGY',
    order: 10,
    name: 'Rasa Aesthetics, Terminology & Music Pedagogy',
    nameHi: 'रस सिद्धांत, शब्दावली एवं संगीत शिक्षण शास्त्र',
    shortName: 'Aesthetics & Pedagogy',
    dailyQuota: 3,
    historicalWeightRange: '3–4% (Review Est.)',
    sourceConfidence: 'BSEB STET / Official Syllabus Extension',
    recommendedCategories: ['conceptual', 'application', 'analytical'],
    pyqHotspots: ['Navarasa & Raga-Rasa association', 'Nayaka-Nayika & Vaggeyakara/Kalawant traits', 'Music teaching methods, lesson planning, micro-teaching & sound therapy'],
    subtopics: [
      'Rasa Siddhanta (Bharata’s 8 + Abhinavagupta’s 9th Shanta Rasa), Sthayi Bhava & Raga-Rasa correspondence (Shringara, Veera, Karuna, Shanta)',
      'Qualities & demerits of Gayaka, Vaggeyakara, Kalawant, Pandit; Nayaka-Nayika concepts in Khayal/Thumri',
      'Music Pedagogy (STET Art of Teaching overlap): Instructional objectives (Bloom’s taxonomy), Lesson Planning, Demonstration/Imitation method, Micro-teaching, Assessment of practical music',
      'Applied Acoustics & Music Therapy basics (Naad Chikitsa, frequency ratios, auditory hygiene & stage acoustics)',
    ],
    terminology: ['नवरस', 'स्थायी भाव', 'वाग्गेयकार', 'कलावंत्', 'सूक्ष्म शिक्षण', 'पाठ योजना', 'नाद चिकित्सा'],
    academicReferences: ['Natyashastra Ch. 6–7 (Rasa)', 'Bihar STET Part 2 Art of Teaching'],
  },
];

export const TRE_MUSIC_UNIT_BY_CODE = Object.fromEntries(
  TRE_MUSIC_UNITS.map((u) => [u.code, u])
) as Record<TreMusicUnitCode, TreMusicUnitDefinition>;

export const TRE_MUSIC_TOTAL_DAILY_QUOTA = TRE_MUSIC_UNITS.reduce((acc, u) => acc + u.dailyQuota, 0); // 80

/**
 * Transparent Historical Examination Analysis Report (TRE 1.0 → TRE 4.0)
 * Strictly distinguishes verified official bpsc.bih.nic.in facts from memory-based review ranges.
 */
export const TRE_MUSIC_HISTORICAL_REPORT = {
  lastUpdated: '2026-12-28',
  disclaimer:
    'Official pattern & rule details are sourced from BPSC notifications (bpsc.bih.nic.in) and BSEB STET Paper 2 outlines. Topic-wise percentage ranges reflect aggregated TRE 2.0 & TRE 3.0 paper reviews/memory-based summaries — NOT fabricated exact official question counts. Modelled daily questions are clearly labelled and NEVER falsely represented as official PYQs.',
  exams: [
    {
      phase: 'TRE 1.0 (2023)',
      sourceType: 'Official Notification Pattern',
      structure: 'Separate Language paper (100 Qs) + GS & Subject paper (120 Qs: 40 GS + 80 Subject)',
      options: '5 Options (A–E; D = More than one, E = None)',
      negativeMarking: 'Withdrawn / No negative marking',
      difficultyObserved: 'Moderate',
      notes: 'Introduced multi-statement traps & Option D/E elimination pressure. Music primarily tested foundational NCERT + graduation theory.',
    },
    {
      phase: 'TRE 2.0 (Dec 2023)',
      sourceType: 'Official Answer Key + Review Summaries',
      structure: 'Single 150-Q booklet / 150 mins: Part I Language 30 (qualifying 30%) + Part II GS 40 + Part III Music 80',
      options: '5 Options (A–E; D = More than one, E = None)',
      negativeMarking: 'None (0 penalty)',
      difficultyObserved: 'Moderate to Difficult',
      notes: 'Shifted deeper into Granthas (Natyashastra, Sangeet Ratnakara, Brihaddeshi), statement-based questions, Layakari arithmetic & Thaat/Vadi-Samvadi distinctions.',
    },
    {
      phase: 'TRE 3.0 (July 2024)',
      sourceType: 'Official Answer Key + Review Summaries',
      structure: 'Single 150-Q booklet / 150 mins: Part I Language 30 (qualifying) + Part II GS 40 + Part III Music 80',
      options: '5 Options (A–E)',
      negativeMarking: 'None (0 penalty)',
      difficultyObserved: 'Moderate',
      notes: 'Balanced standard Bhatkhande theory, Raga Parichay, Tala Matra/Vibhag/Khali, Maestro contributions, and Bihar regional folk traditions (Kajari, Chaiti, Sohar).',
    },
    {
      phase: 'TRE 4.0 (Advt. 15/2026)',
      sourceType: 'Official Notification (Exam Date Pending)',
      structure: '150 Qs / 150 Marks / 150 mins (Part I: 30 Qualifying, Part II: 40 GS, Part III: 80 Music)',
      options: '5 Options (Option E redefined as intentional skip/not-attempted — verify final booklet!)',
      negativeMarking: '−1/3rd (−0.33) announced for wrong answers; verify final exam booklet instructions',
      difficultyObserved: 'Target: Moderate → Slightly Above Historical Avg',
      notes: 'Applications closed Nov 3, 2026; written exam date NOT yet officially announced as of Dec 2026. Target date remains configurable in Abhyas.',
    },
  ],
  trendsSummary: [
    'Core theory (Acoustics/Naad/Shruti/Swara + Ragas/Thaats + Talas/Layakari) accounts for ~45–52% of Part III Music across TRE 2.0/3.0 reviews.',
    'Treatises (Granthas), History, Gharanas & Biographies account for ~30–36%, rewarding precise author-text-era pairings over vague recall.',
    'Comparative Carnatic theory, Vadyavarga/Notation, Bihar Folk & Aesthetics/Pedagogy form the remaining ~16–22% — often separating high merit scorers.',
    'Multi-statement & comparative distinction questions ("Which pair/statement is accurate?") are key differentiators — avoid preparing exclusively via one-line trivia.',
    'Abhyas Daily Quiz keeps 4 distinct options (A–D) for clean bilingual CBT compatibility with existing quizzes while calibrating difficulty slightly ABOVE the TRE 2.0/3.0 average.',
  ],
  officialPortals: [
    { label: 'BPSC Official Portal', url: 'https://bpsc.bih.nic.in' },
    { label: 'Bihar STET / BSEB Reference', url: 'https://secondary.biharboardonline.com' },
  ],
};

/* ─── BPSC TRE Part II – General Studies (40 Questions Daily, PYQ-Analysed) ─── */

export type TreGsUnitCode =
  | 'GS_MATH'
  | 'GS_SCIENCE'
  | 'GS_HISTORY'
  | 'GS_GEOGRAPHY'
  | 'GS_CA_GA'
  | 'GS_BIHAR_GK'
  | 'GS_POLITY_ECON';

export interface TreGsUnitDefinition {
  code: TreGsUnitCode;
  subjectCode: string; // Maps cleanly into existing TRE subject codes (MATH, SCI, HIST, IND_GEO, GLO_GEO, etc.)
  subjectName: string;
  order: number;
  name: string;
  nameHi: string;
  shortName: string;
  dailyQuota: number; // EXACT sum across 7 units = 40 questions
  historicalWeightRange: string; // Estimated TRE 1.0–3.0 PYQ review range (BPSC publishes no rigid fixed quota!)
  subtopics: string[];
  pyqHotspots: string[];
  academicReferences: string[];
}

/**
 * 7 Part II General Studies Units covering the EXACT 40-mark BPSC TRE TGT/PGT Merit GS paper.
 * Quotas sum to EXACTLY 40 (8 + 8 + 8 + 6 + 5 + 3 + 2 = 40).
 */
export const TRE_GS_UNITS: TreGsUnitDefinition[] = [
  {
    code: 'GS_MATH',
    subjectCode: 'MATH',
    subjectName: 'Elementary Math & Reasoning',
    order: 1,
    name: 'Elementary Mathematics & Mental Ability',
    nameHi: 'प्राथमिक गणित एवं मानसिक क्षमता',
    shortName: 'Math & Reasoning',
    dailyQuota: 8,
    historicalWeightRange: '7–10 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Percentage, Profit & Loss, Discount, Ratio & Proportion, Average',
      'Simple & Compound Interest, Time & Work, Pipes, Time-Speed-Distance',
      'Number System, HCF/LCM, Simplification, Basic Algebra & Linear/Quadratic Equations',
      'Mensuration (Area, Perimeter, Volume of cylinder/cone/sphere) & Basic Geometry',
      'Reasoning: Number/Letter Series, Coding-Decoding, Blood Relations, Direction Sense, Syllogism',
    ],
    pyqHotspots: ['Profit/Loss & successive discounts', 'Compound interest difference', 'Linear equations & mensuration', 'Number series & coding-decoding'],
    academicReferences: ['NCERT / SCERT Bihar Maths Class 6–10', 'BPSC TRE 1.0–3.0 GS Papers'],
  },
  {
    code: 'GS_SCIENCE',
    subjectCode: 'SCI',
    subjectName: 'General Science',
    order: 2,
    name: 'General Science (Physics, Chemistry, Biology)',
    nameHi: 'सामान्य विज्ञान (भौतिकी, रसायन, जीवविज्ञान)',
    shortName: 'General Science',
    dailyQuota: 8,
    historicalWeightRange: '7–9 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Physics: Light (mirrors/lenses, human eye), Electricity (Ohm’s law, power), Motion, Force, Sound & SI Units',
      'Chemistry: Acids, Bases & Salts, pH scale, Metals & Non-metals, Alloys, Carbon compounds, Chemical reactions',
      'Biology: Cell organelles, Nutrition, Digestion, Respiration, Circulatory & Nervous systems, Hormones',
      'Human Diseases (bacterial/viral/deficiency), Vitamins, Vaccines, Plant Physiology & Genetics basics',
    ],
    pyqHotspots: ['Mirror/lens formulas & SI units', 'pH, alloys & baking/washing soda', 'Deficiency diseases & vitamins', 'Human endocrine/digestive system'],
    academicReferences: ['Bihar SCERT & NCERT Science Class 6–10'],
  },
  {
    code: 'GS_HISTORY',
    subjectCode: 'HIST',
    subjectName: 'Indian History & National Movement',
    order: 3,
    name: 'Indian History & National Movement (INM)',
    nameHi: 'भारतीय इतिहास एवं राष्ट्रीय आंदोलन',
    shortName: 'History & INM',
    dailyQuota: 8,
    historicalWeightRange: '7–9 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Revolt of 1857 (causes, leaders incl. Kunwar Singh), Socio-Religious Reform Movements (Brahmo Samaj, Arya Samaj)',
      'Indian National Congress sessions, Partition of Bengal (1905), Swadeshi, Surat Split, Home Rule League',
      'Gandhian Era: Champaran (1917), Kheda, Non-Cooperation, Civil Disobedience (Dandi March), Quit India (1942)',
      'Revolutionary movements, Subhas Chandra Bose (INA), Cabinet Mission, Constitutional Acts (1909, 1919, 1935)',
      'Ancient & Medieval highlights: Indus Valley, Mauryas/Ashoka, Guptas, Bhakti & Sufi movements, Mughal administration',
    ],
    pyqHotspots: ['Champaran Satyagraha & Bihar freedom fighters', 'INC session presidents & years', '1857 revolt leaders', 'Quit India & Civil Disobedience chronology'],
    academicReferences: ['NCERT History Class 8–10 & Bipan Chandra (INM)', 'Bihar SCERT History'],
  },
  {
    code: 'GS_GEOGRAPHY',
    subjectCode: 'IND_GEO',
    subjectName: 'Geography & Environment',
    order: 4,
    name: 'Geography (India, World & Environment)',
    nameHi: 'भूगोल एवं पर्यावरण',
    shortName: 'Geography & Env',
    dailyQuota: 6,
    historicalWeightRange: '5–7 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Indian Physiography: Himalayas, Northern Plains, Peninsular Plateau, Western/Eastern Ghats, Passes & Islands',
      'Indian Drainage: Ganga, Brahmaputra, Indus & Peninsular rivers; Dams & Multipurpose projects',
      'Climate, Indian Monsoon, Soils (Alluvial, Black, Red, Laterite), Natural Vegetation, National Parks & Ramsar sites',
      'Agriculture (Kharif/Rabi), Minerals, Industries, Transport & World Geography (straits, continents, latitude/longitude)',
      'Environment & Ecology: Ecosystems, Biodiversity hotspots, Greenhouse effect, Ozone depletion, Pollution Acts',
    ],
    pyqHotspots: ['Indian rivers & tributaries', 'Soil types & crop pairing', 'National parks & biosphere reserves', 'Monsoon & climate layers'],
    academicReferences: ['NCERT / SCERT Geography Class 6–10'],
  },
  {
    code: 'GS_CA_GA',
    subjectCode: 'GEN_AWARENESS',
    subjectName: 'Current Affairs & General Awareness',
    order: 5,
    name: 'Current Affairs & Static General Awareness',
    nameHi: 'समसामयिकी एवं सामान्य जागरूकता',
    shortName: 'Current Affairs & GA',
    dailyQuota: 5,
    historicalWeightRange: '5–7 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Static GA: International organisations & HQs (UN, WHO, IMF, WTO), Important days, Books & Authors, Classical dances',
      'Major National Schemes, Scientific Missions (ISRO milestones), Awards (Bharat Ratna, Nobel, Padma, Sahitya Akademi)',
      'Sports tournaments, Summits & Conferences, Important Constitutional/Institutional appointments',
    ],
    pyqHotspots: ['Verified national schemes & awards', 'ISRO/science developments', 'International HQs & summits', 'Important books & authors'],
    academicReferences: ['PIB, Official Govt Releases & Standard Static GA'],
  },
  {
    code: 'GS_BIHAR_GK',
    subjectCode: 'BIHAR_GK',
    subjectName: 'Bihar Special GK',
    order: 6,
    name: 'Bihar Special General Knowledge',
    nameHi: 'बिहार विशेष सामान्य ज्ञान',
    shortName: 'Bihar GK',
    dailyQuota: 3,
    historicalWeightRange: '4–6 Qs (incl. Hist/Geo/CA overlap)',
    subtopics: [
      'Bihar History: Magadh Empire, Nalanda & Vikramshila, Buddhism/Jainism in Bihar, 1942 Quit India in Bihar',
      'Bihar Geography: Ganga plains, Kosi, Gandak, Son, Bagmati, soils, Valmiki Tiger Reserve, Kanwar Lake, agro-climatic zones',
      'Bihar Economy, Districts, Census highlights (2011 verified data), Art & Culture (Madhubani, Chhath, Folk heritage)',
    ],
    pyqHotspots: ['Bihar rivers & districts', 'Census 2011 literacy/sex ratio', 'Ancient Magadh/Nalanda facts', 'Bihar freedom struggle'],
    academicReferences: ['Bihar SCERT Textbooks & Census 2011 Official Data'],
  },
  {
    code: 'GS_POLITY_ECON',
    subjectCode: 'POLITY_ECON',
    subjectName: 'Indian Polity & Economy',
    order: 7,
    name: 'Indian Polity & Basic Economy',
    nameHi: 'भारतीय राजव्यवस्था एवं अर्थव्यवस्था',
    shortName: 'Polity & Economy',
    dailyQuota: 2,
    historicalWeightRange: '1–3 Qs (TRE 1–3 Review Est.)',
    subtopics: [
      'Indian Constitution: Preamble, Fundamental Rights (Art 12–35), DPSP (Art 36–51), Fundamental Duties, Important Amendments',
      'Parliament, President, Governor, Supreme Court, Election Commission & Panchayati Raj (73rd/74th Amendments)',
      'Basic Economy: GDP/GNP, Inflation, RBI Repo/CRR/SLR, Fiscal Deficit, NITI Aayog, Five-Year Plans & Union Budget basics',
    ],
    pyqHotspots: ['Fundamental Rights & Articles', '73rd Amendment / Panchayati Raj', 'Constitutional bodies', 'GDP & monetary policy basics'],
    academicReferences: ['NCERT Political Science & Economics Class 9–11'],
  },
];

export const TRE_GS_TOTAL_DAILY_QUOTA = TRE_GS_UNITS.reduce((acc, u) => acc + u.dailyQuota, 0); // 40

export const TRE_GS_ANALYSIS_NOTE =
  'BPSC does NOT publish a rigid per-subject numerical breakup for Part II (40 GS marks). Quotas above (Math/Reasoning 8, Science 8, History/INM 8, Geography/Env 6, CA/GA 5, Bihar GK 3, Polity/Econ 2 = 40) reflect observed TRE 1.0–3.0 PYQ review ranges anchored to Bihar SCERT & NCERT Class 6–10.';

