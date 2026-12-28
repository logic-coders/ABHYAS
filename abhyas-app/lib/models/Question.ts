import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true }, // 'DEFAULT' | 'SEBI_P1_P2' | 'SEBI_P2_P2'
  subjectCode: { type: String, required: true, index: true },
  subjectName: { type: String, required: true },
  topic: { type: String, default: 'General' },
  questionType: { type: String, enum: ['MCQ', 'NAT', 'CODING'], required: true, default: 'MCQ' },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'advanced'], required: true, default: 'medium' },
  text: { type: String, required: true },
  options: [{ type: String }], // 4 options for MCQ, empty for NAT
  textHi: { type: String, default: '' },
  optionsHi: [{ type: String }],
  correctAnswer: { type: String, required: true }, // 'A'|'B'|'C'|'D' for MCQ, numeric string for NAT
  natRange: {
    min: { type: Number },
    max: { type: Number },
  },
  explanation: { type: String, required: true },
  explanationHi: { type: String, default: '' },
  codingSpec: {
    tier: { type: String, enum: ['SIMPLE', 'MEDIUM', 'HIGH'] },
    maxMarks: { type: Number },
    inputFormat: { type: String },
    outputFormat: { type: String },
    constraints: { type: String },
    sampleCases: [{ input: String, output: String, explanation: String }],
    hiddenCases: [{ input: String, output: String, description: String }],
    starterCode: { python: String, java: String, cpp: String },
    referenceCode: { python: String, java: String, cpp: String },
    timeComplexity: { type: String },
    spaceComplexity: { type: String },
  },
  curriculumMeta: {
    stage: { type: Number },
    weekNumber: { type: Number },
    dayNumber: { type: Number },
    unit: { type: String },
  },
  fingerprint: { type: String, required: true }, // Normalized exact-match key
  numericSkeleton: { type: String, default: '' }, // Numbers replaced with '#' to catch templated clones
  tokens: [{ type: String }], // Stopword-free normalized tokens for fast lexical similarity
  embedding: [{ type: Number }], // Compact 256-dim dense vector for semantic dedup
  source: { type: String, enum: ['ai-daily', 'admin', 'legacy'], default: 'ai-daily' },
  generatedDate: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)
  isPublished: { type: Boolean, default: false, index: true },
  publishedInQuizId: { type: String, default: null, index: true },
  metadata: {
    treMusicRelevant: { type: Boolean, default: false },
    syllabusUnit: { type: String },
    questionCategory: { type: String }, // 'conceptual' | 'historical' | 'technical' | 'analytical' | 'application'
    academicBasis: { type: String },
    isModelledPractice: { type: Boolean, default: true },
    layerVerifiedCount: { type: Number, default: 2 },
    provider: { type: String },
    model: { type: String },
    marks: { type: Number, default: 1 },
    pass1Verified: { type: Boolean, default: false },
    pass2Verified: { type: Boolean, default: false },
    verifiedAt: { type: String },
    verificationNotes: { type: String },
  },
  createdAt: { type: String, required: true },
});

// Hard database-level uniqueness guarantee for normalized question stems per exam
QuestionSchema.index({ examCode: 1, fingerprint: 1 }, { unique: true });
QuestionSchema.index({ examCode: 1, isPublished: 1, generatedDate: -1 });
QuestionSchema.index({ examCode: 1, isPublished: 1, subjectCode: 1, difficulty: 1 });
QuestionSchema.index({ examCode: 1, paperCode: 1, isPublished: 1, generatedDate: -1 });

export const Question =
  mongoose.models.Question ||
  mongoose.model('Question', QuestionSchema);
