import { NextRequest, NextResponse } from 'next/server';
import { getTestSeriesMetadata, addTestSeries } from '@/lib/db/metadata-store';
import { TestSeries, Subject, SUBJECTS, ExamCode, isValidExamCode } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';
import { getUser } from '@/lib/utils/auth';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';

/**
 * GET /api/test-series
 * Returns test series strictly scoped to the candidate's active exam (TRE).
 * Admin users may pass ?examCode=TRE|GATE|SEBI|RBI to inspect a specific exam.
 */
export async function GET(request: NextRequest) {
  try {
    const authUser = await getFreshAuthenticatedUser(request);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const streakOnly = searchParams.get('streakOnly') === 'true';
    const requestedExam = searchParams.get('examCode')?.toUpperCase();

    let examCode: ExamCode = 'TRE';
    if (authUser.role === 'admin' && isValidExamCode(requestedExam)) {
      examCode = requestedExam;
    } else if (authUser.selectedExam !== 'TRE') {
      return NextResponse.json(
        { error: `Access denied. Legacy test series belong to TRE, not ${authUser.selectedExam || 'unselected exam'}.` },
        { status: 403 }
      );
    }

    let series = await getTestSeriesMetadata(examCode);

    if (streakOnly) {
      series = series.filter((s) => s.isDailyStreak);
    }

    return NextResponse.json(series);
  } catch (error: any) {
    console.error('Failed to fetch test series:', error);
    return NextResponse.json(
      { error: 'Failed to fetch test series: ' + (error.message || String(error)) },
      { status: 500 }
    );
  }
}

/**
 * POST /api/test-series
 * Creates a new test series.
 * Body: { title, subject, s3Key, startQuestion, endQuestion }
 */
export async function POST(request: Request) {
  try {
    // Check admin role
    const user = await getUser();
    
    if (!user || user.role !== 'admin') {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { title, subject, s3Key, startQuestion, endQuestion } = body;

    // Validation
    if (!title || !subject || !s3Key || !startQuestion || !endQuestion) {
      return NextResponse.json(
        { error: 'All fields are required: title, subject, s3Key, startQuestion, endQuestion' },
        { status: 400 }
      );
    }

    if (startQuestion >= endQuestion) {
      return NextResponse.json(
        { error: 'Start question must be less than end question' },
        { status: 400 }
      );
    }

    if (!SUBJECTS.includes(subject)) {
      return NextResponse.json(
        { error: `Invalid subject. Must be one of: ${SUBJECTS.join(', ')}` },
        { status: 400 }
      );
    }

    const testType = body.testType || 'prev-year';
    const durationMinutes = body.durationMinutes || (testType === 'prev-year' ? 150 : 80);

    const entry: TestSeries = {
      id: uuidv4(),
      title,
      subject,
      s3Key,
      startQuestion: Number(startQuestion),
      endQuestion: Number(endQuestion),
      createdAt: new Date().toISOString(),
      testType,
      durationMinutes,
      isRandom: false,
      examCode: 'TRE',
    };

    await addTestSeries(entry);

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error('Failed to create test series:', error);
    return NextResponse.json(
      { error: 'Failed to create test series' },
      { status: 500 }
    );
  }
}
