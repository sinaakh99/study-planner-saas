import EditableSchedule from "./EditableSchedule";

type SearchParams = {
  [key: string]: string | undefined;
};

export type CourseInput = {
  name: string;
  examDate: string;
  difficulty: number;
};

type WeightedCourse = CourseInput & {
  weight: number;
  normalizedWeight: number;
  allocatedHours: number;
};

export type StudyBlock = {
  day: string;
  course: string;
  sessionType: string;
  hours: number;
};

type PhasePlan = {
  title: string;
  activeCourses: WeightedCourse[];
};

function roundToOne(num: number) {
  return Math.round(num * 10) / 10;
}

function parseLocalDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysUntilExam(examDate: string) {
  if (!examDate) return 30;

  const exam = parseLocalDate(examDate);

  const today = new Date();
  const todayLocal = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const diffMs = exam.getTime() - todayLocal.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return Math.max(diffDays, 1);
}

function formatDate(dateString: string) {
  if (!dateString) return "No exam date";

  const date = parseLocalDate(dateString);

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function buildCourseWeights(
  courses: CourseInput[],
  hoursPerWeek: number
): WeightedCourse[] {
  if (courses.length === 0) return [];

  const rawWeights = courses.map((course) => {
    const urgency = 1 / daysUntilExam(course.examDate);
    const difficultyFactor = course.difficulty;

    return {
      ...course,
      weight: difficultyFactor * urgency,
    };
  });

  const totalWeight = rawWeights.reduce((sum, course) => sum + course.weight, 0);

  const preliminary = rawWeights.map((course) => {
    const normalizedWeight =
      totalWeight > 0 ? course.weight / totalWeight : 1 / courses.length;

    return {
      ...course,
      normalizedWeight,
      allocatedHours: roundToOne(hoursPerWeek * normalizedWeight),
    };
  });

  const currentTotal = preliminary.reduce(
    (sum, course) => sum + course.allocatedHours,
    0
  );

  const difference = roundToOne(hoursPerWeek - currentTotal);

  if (preliminary.length > 0 && difference !== 0) {
    preliminary[0].allocatedHours = roundToOne(
      preliminary[0].allocatedHours + difference
    );
  }

  return preliminary;
}

function distributeHoursAcrossDays(
  totalHours: number,
  selectedDays: string[]
): number[] {
  const dayCount = selectedDays.length;
  if (dayCount === 0) return [];

  const base = Math.floor((totalHours / dayCount) * 10) / 10;
  const hours = Array(dayCount).fill(base) as number[];

  let used = roundToOne(base * dayCount);
  let remaining = roundToOne(totalHours - used);

  let i = 0;
  while (remaining > 0 && hours.length > 0) {
    hours[i] = roundToOne(hours[i] + 0.1);
    remaining = roundToOne(remaining - 0.1);
    i = (i + 1) % hours.length;
  }

  return hours;
}

function chooseTopCourses(
  remainingCourses: Array<WeightedCourse & { remaining: number }>,
  maxCount: number
) {
  return [...remainingCourses]
    .filter((course) => course.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining)
    .slice(0, maxCount);
}

function splitDayIntoBlocks(
  dayHours: number,
  chosenCourses: Array<WeightedCourse & { remaining: number }>
) {
  if (chosenCourses.length === 0) return [];

  let blockCount = 1;
  if (dayHours >= 4.5) blockCount = 3;
  else if (dayHours >= 2) blockCount = 2;

  blockCount = Math.min(blockCount, chosenCourses.length);

  if (blockCount === 1) {
    return [
      {
        courseName: chosenCourses[0].name,
        hours: roundToOne(dayHours),
      },
    ];
  }

  const selected = chosenCourses.slice(0, blockCount);
  const totalRemaining = selected.reduce((sum, c) => sum + c.remaining, 0);

  let blocks = selected.map((course) => ({
    courseName: course.name,
    hours: roundToOne(dayHours * (course.remaining / totalRemaining)),
  }));

  const currentTotal = roundToOne(blocks.reduce((sum, b) => sum + b.hours, 0));
  const diff = roundToOne(dayHours - currentTotal);

  if (blocks.length > 0 && diff !== 0) {
    blocks[0].hours = roundToOne(blocks[0].hours + diff);
  }

  blocks = blocks.filter((block) => block.hours > 0);

  return blocks;
}

function generateStudyPlan(
  courses: CourseInput[],
  hoursPerWeek: number,
  selectedDays: string[]
) {
  const sessionTypes = [
    "review",
    "practice questions",
    "active recall",
    "notes + summary",
    "problem solving",
    "weak areas review",
    "mock quiz",
  ];

  if (courses.length === 0 || selectedDays.length === 0) {
    return {
      blocks: [] as StudyBlock[],
      courseHours: [] as WeightedCourse[],
    };
  }

  const courseHours = buildCourseWeights(courses, hoursPerWeek);

  const remainingCourses = courseHours.map((course) => ({
    ...course,
    remaining: course.allocatedHours,
  }));

  const dailyHours = distributeHoursAcrossDays(hoursPerWeek, selectedDays);
  const blocks: StudyBlock[] = [];

  let sessionIndex = 0;

  for (let i = 0; i < selectedDays.length; i++) {
    const day = selectedDays[i];
    const dayHours = dailyHours[i];

    const chosenCourses = chooseTopCourses(remainingCourses, 3);
    const dayBlocks = splitDayIntoBlocks(dayHours, chosenCourses);

    for (const block of dayBlocks) {
      blocks.push({
        day,
        course: block.courseName,
        sessionType: sessionTypes[sessionIndex % sessionTypes.length],
        hours: block.hours,
      });

      const matchingCourse = remainingCourses.find(
        (course) => course.name === block.courseName
      );

      if (matchingCourse) {
        matchingCourse.remaining = roundToOne(
          Math.max(0, matchingCourse.remaining - block.hours)
        );
      }

      sessionIndex++;
    }
  }

  return {
    blocks,
    courseHours,
  };
}

function extractCourses(params: SearchParams): CourseInput[] {
  const courses: CourseInput[] = [];
  let index = 1;

  while (params[`course${index}`]) {
    const name = params[`course${index}`]?.trim() || "";
    const examDate = params[`examDate${index}`] || "";
    const difficulty = Number(params[`difficulty${index}`] || 3);

    if (name) {
      courses.push({
        name,
        examDate,
        difficulty,
      });
    }

    index++;
  }

  return courses;
}

function buildPhases(courses: CourseInput[], hoursPerWeek: number): PhasePlan[] {
  const datedCourses = [...courses]
    .filter((course) => course.examDate)
    .sort(
      (a, b) =>
        parseLocalDate(a.examDate).getTime() -
        parseLocalDate(b.examDate).getTime()
    );

  const uniqueExamDates = [...new Set(datedCourses.map((c) => c.examDate))];
  const phases: PhasePlan[] = [];

  if (courses.length > 0) {
    phases.push({
      title: "Current phase",
      activeCourses: buildCourseWeights(courses, hoursPerWeek),
    });
  }

  for (let i = 0; i < uniqueExamDates.length; i++) {
    const date = uniqueExamDates[i];

    const remainingCourses = courses.filter((course) => {
      if (!course.examDate) return true;
      return (
        parseLocalDate(course.examDate).getTime() >
        parseLocalDate(date).getTime()
      );
    });

    if (remainingCourses.length > 0) {
      phases.push({
        title: `After ${formatDate(date)}`,
        activeCourses: buildCourseWeights(remainingCourses, hoursPerWeek),
      });
    }
  }

  return phases;
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const hoursPerWeek = Number(params.hoursPerWeek || 10);

  const selectedDays =
    params.selectedDays
      ?.split(",")
      .map((day) => day.trim())
      .filter(Boolean) || [];

  const courses = extractCourses(params);

  const { blocks, courseHours } = generateStudyPlan(
    courses,
    hoursPerWeek,
    selectedDays
  );

  const phases = buildPhases(courses, hoursPerWeek);

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold">Your Study Plan</h1>
        <p className="mt-2 text-slate-600">
          Here is your generated schedule based on workload, difficulty, exam
          timing, and your available days.
        </p>

        <div className="mt-8 rounded-2xl bg-slate-100 p-6">
          <h2 className="text-xl font-semibold">Summary</h2>
          <p className="mt-3">
            <strong>Total hours per week:</strong> {hoursPerWeek}
          </p>
          <p className="mt-2">
            <strong>Available days:</strong>{" "}
            {selectedDays.length > 0 ? selectedDays.join(", ") : "None selected"}
          </p>
          <p className="mt-2">
            <strong>Total courses:</strong> {courseHours.length}
          </p>

          <div className="mt-4 space-y-3">
            {courseHours.length > 0 ? (
              courseHours.map((course, index) => (
                <div key={index} className="rounded-xl bg-white p-4">
                  <p>
                    <strong>Course:</strong> {course.name}
                  </p>
                  <p>
                    <strong>Exam Date:</strong> {course.examDate || "Not provided"}
                  </p>
                  <p>
                    <strong>Difficulty:</strong> {course.difficulty}/5
                  </p>
                  <p>
                    <strong>Estimated weekly allocation:</strong>{" "}
                    {course.allocatedHours} hours
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-white p-4">No course data found.</div>
            )}
          </div>
        </div>

        <EditableSchedule
          initialBlocks={blocks}
          initialCourses={courses}
          selectedDays={selectedDays}
          plannedTotalHours={hoursPerWeek}
        />

        <div className="mt-10">
          <h2 className="text-xl font-semibold">Upcoming Plan Changes</h2>
          <div className="mt-4 space-y-4">
            {phases.map((phase, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 p-5">
                <h3 className="text-lg font-semibold">{phase.title}</h3>
                <div className="mt-3 space-y-3">
                  {phase.activeCourses.map((course, courseIndex) => (
                    <div
                      key={courseIndex}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <p className="font-medium">{course.name}</p>
                      <p className="text-slate-600">
                        Difficulty: {course.difficulty}/5
                      </p>
                      <p className="text-sm text-slate-500">
                        Weekly allocation: {course.allocatedHours} hours
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}