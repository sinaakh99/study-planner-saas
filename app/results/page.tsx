type SearchParams = {
  course1?: string;
  examDate1?: string;
  difficulty1?: string;
  course2?: string;
  examDate2?: string;
  difficulty2?: string;
  hoursPerWeek?: string;
  selectedDays?: string;
};

type CourseInput = {
  name: string;
  examDate: string;
  difficulty: number;
};

type WeightedCourse = CourseInput & {
  weight: number;
  normalizedWeight: number;
  allocatedHours: number;
};

type StudyBlock = {
  day: string;
  course: string;
  sessionType: string;
  hours: number;
};

function roundToOne(num: number) {
  return Math.round(num * 10) / 10;
}

function daysUntilExam(examDate: string) {
  if (!examDate) return 30;

  const today = new Date();
  const exam = new Date(examDate);

  const diffMs = exam.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return Math.max(diffDays, 1);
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

  if (chosenCourses.length === 1 || dayHours < 2) {
    return [
      {
        courseName: chosenCourses[0].name,
        hours: roundToOne(dayHours),
      },
    ];
  }

  const first = chosenCourses[0];
  const second = chosenCourses[1];
  const totalRemaining = first.remaining + second.remaining;

  let firstHours = roundToOne(dayHours * (first.remaining / totalRemaining));
  let secondHours = roundToOne(dayHours - firstHours);

  if (firstHours < 0.5) {
    firstHours = 0.5;
    secondHours = roundToOne(dayHours - firstHours);
  }

  if (secondHours < 0.5) {
    secondHours = 0.5;
    firstHours = roundToOne(dayHours - secondHours);
  }

  return [
    { courseName: first.name, hours: firstHours },
    { courseName: second.name, hours: secondHours },
  ].filter((block) => block.hours > 0);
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

  if (courses.length === 0) {
    return {
      blocks: [] as StudyBlock[],
      courseHours: [] as WeightedCourse[],
    };
  }

  if (selectedDays.length === 0) {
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

    const chosenCourses = chooseTopCourses(remainingCourses, 2);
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

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const course1 = params.course1?.trim() || "";
  const examDate1 = params.examDate1 || "";
  const difficulty1 = Number(params.difficulty1 || 3);

  const course2 = params.course2?.trim() || "";
  const examDate2 = params.examDate2 || "";
  const difficulty2 = Number(params.difficulty2 || 3);

  const hoursPerWeek = Number(params.hoursPerWeek || 10);

  const selectedDays =
    params.selectedDays
      ?.split(",")
      .map((day) => day.trim())
      .filter(Boolean) || [];

  const courses: CourseInput[] = [];

  if (course1) {
    courses.push({
      name: course1,
      examDate: examDate1,
      difficulty: difficulty1,
    });
  }

  if (course2) {
    courses.push({
      name: course2,
      examDate: examDate2,
      difficulty: difficulty2,
    });
  }

  const { blocks, courseHours } = generateStudyPlan(
    courses,
    hoursPerWeek,
    selectedDays
  );

  const groupedByDay = selectedDays.map((day) => ({
    day,
    blocks: blocks.filter((block) => block.day === day),
  }));

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold">Your Study Plan</h1>
        <p className="mt-2 text-slate-600">
          Here is your generated schedule based on workload, difficulty, exam timing, and your available days.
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
                    <strong>Estimated weekly allocation:</strong> {course.allocatedHours} hours
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-white p-4">No course data found.</div>
            )}
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-xl font-semibold">Weekly Schedule</h2>

          <div className="mt-4 space-y-4">
            {groupedByDay.map(({ day, blocks }) => (
              <div key={day} className="rounded-2xl border border-slate-200 p-5">
                <h3 className="text-lg font-semibold">{day}</h3>

                {blocks.length > 0 ? (
                  <div className="mt-3 space-y-3">
                    {blocks.map((block, index) => (
                      <div
                        key={`${day}-${index}`}
                        className="rounded-xl bg-slate-50 p-4"
                      >
                        <p className="font-medium">{block.course}</p>
                        <p className="text-slate-600">{block.sessionType}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {block.hours} hour{block.hours === 1 ? "" : "s"}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-slate-500">No study block assigned.</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}