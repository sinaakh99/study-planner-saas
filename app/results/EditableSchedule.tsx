"use client";

import { useEffect, useMemo, useState } from "react";
import type { CourseInput, StudyBlock } from "./page";

type EditableScheduleProps = {
  initialBlocks: StudyBlock[];
  initialCourses: CourseInput[];
  selectedDays: string[];
  plannedTotalHours: number;
};

const defaultSessionTypes = [
  "review",
  "practice questions",
  "active recall",
  "notes + summary",
  "problem solving",
  "weak areas review",
  "mock quiz",
];

const courseColorPalette = [
  {
    card: "bg-emerald-50 border-emerald-200",
    badge: "bg-emerald-100 text-emerald-700",
    accent: "border-l-emerald-500",
  },
  {
    card: "bg-blue-50 border-blue-200",
    badge: "bg-blue-100 text-blue-700",
    accent: "border-l-blue-500",
  },
  {
    card: "bg-violet-50 border-violet-200",
    badge: "bg-violet-100 text-violet-700",
    accent: "border-l-violet-500",
  },
  {
    card: "bg-amber-50 border-amber-200",
    badge: "bg-amber-100 text-amber-700",
    accent: "border-l-amber-500",
  },
  {
    card: "bg-rose-50 border-rose-200",
    badge: "bg-rose-100 text-rose-700",
    accent: "border-l-rose-500",
  },
  {
    card: "bg-cyan-50 border-cyan-200",
    badge: "bg-cyan-100 text-cyan-700",
    accent: "border-l-cyan-500",
  },
  {
    card: "bg-fuchsia-50 border-fuchsia-200",
    badge: "bg-fuchsia-100 text-fuchsia-700",
    accent: "border-l-fuchsia-500",
  },
  {
    card: "bg-lime-50 border-lime-200",
    badge: "bg-lime-100 text-lime-700",
    accent: "border-l-lime-500",
  },
];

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

function buildCourseWeights(courses: CourseInput[], totalHours: number) {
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
      allocatedHours: roundToOne(totalHours * normalizedWeight),
    };
  });

  const currentTotal = preliminary.reduce(
    (sum, course) => sum + course.allocatedHours,
    0
  );

  const difference = roundToOne(totalHours - currentTotal);

  if (preliminary.length > 0 && difference !== 0) {
    preliminary[0].allocatedHours = roundToOne(
      preliminary[0].allocatedHours + difference
    );
  }

  return preliminary;
}

function chooseTopCourses(
  remainingCourses: Array<
    CourseInput & { allocatedHours: number; remaining: number }
  >,
  maxCount: number
) {
  return [...remainingCourses]
    .filter((course) => course.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining)
    .slice(0, maxCount);
}

function splitHoursAcrossChosenCourses(
  totalHours: number,
  chosenCourses: Array<
    CourseInput & { allocatedHours: number; remaining: number }
  >
) {
  if (chosenCourses.length === 0) return [];

  let blockCount = 1;
  if (totalHours >= 4.5) blockCount = 3;
  else if (totalHours >= 2) blockCount = 2;

  blockCount = Math.min(blockCount, chosenCourses.length);

  if (blockCount === 1) {
    return [
      {
        courseName: chosenCourses[0].name,
        hours: roundToOne(totalHours),
      },
    ];
  }

  const selected = chosenCourses.slice(0, blockCount);
  const totalRemaining = selected.reduce((sum, c) => sum + c.remaining, 0);

  let blocks = selected.map((course) => ({
    courseName: course.name,
    hours: roundToOne(totalHours * (course.remaining / totalRemaining)),
  }));

  const currentTotal = roundToOne(blocks.reduce((sum, b) => sum + b.hours, 0));
  const diff = roundToOne(totalHours - currentTotal);

  if (blocks.length > 0 && diff !== 0) {
    blocks[0].hours = roundToOne(blocks[0].hours + diff);
  }

  return blocks.filter((block) => block.hours > 0);
}

function generateStudyPlan(
  courses: CourseInput[],
  hoursPerWeek: number,
  selectedDays: string[]
): StudyBlock[] {
  if (courses.length === 0 || selectedDays.length === 0) return [];

  const sessionTypes = [...defaultSessionTypes];
  const weightedCourses = buildCourseWeights(courses, hoursPerWeek);

  const remainingCourses = weightedCourses.map((course) => ({
    name: course.name,
    examDate: course.examDate,
    difficulty: course.difficulty,
    allocatedHours: course.allocatedHours,
    remaining: course.allocatedHours,
  }));

  const base = Math.floor((hoursPerWeek / selectedDays.length) * 10) / 10;
  const dailyHours = Array(selectedDays.length).fill(base) as number[];

  let used = roundToOne(base * selectedDays.length);
  let remaining = roundToOne(hoursPerWeek - used);

  let idx = 0;
  while (remaining > 0 && dailyHours.length > 0) {
    dailyHours[idx] = roundToOne(dailyHours[idx] + 0.1);
    remaining = roundToOne(remaining - 0.1);
    idx = (idx + 1) % dailyHours.length;
  }

  const blocks: StudyBlock[] = [];
  let sessionIndex = 0;

  for (let i = 0; i < selectedDays.length; i++) {
    const day = selectedDays[i];
    const dayHours = dailyHours[i];
    const chosenCourses = chooseTopCourses(remainingCourses, 3);
    const dayBlocks = splitHoursAcrossChosenCourses(dayHours, chosenCourses);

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

  return blocks;
}

function generateSingleDayPlanUsingDeficits(
  courses: CourseInput[],
  allBlocks: StudyBlock[],
  day: string,
  totalHoursForDay: number,
  plannedTotalHours: number,
  sessionSeed: number
): StudyBlock[] {
  if (courses.length === 0 || totalHoursForDay <= 0) return [];

  const targetWeights = buildCourseWeights(courses, plannedTotalHours);

  const otherDayBlocks = allBlocks.filter((block) => block.day !== day);

  const currentHoursByCourse: Record<string, number> = {};
  for (const course of courses) {
    currentHoursByCourse[course.name] = 0;
  }

  for (const block of otherDayBlocks) {
    currentHoursByCourse[block.course] =
      roundToOne((currentHoursByCourse[block.course] || 0) + block.hours);
  }

  const remainingCourses = targetWeights.map((course) => {
    const assignedElsewhere = currentHoursByCourse[course.name] || 0;
    const deficit = roundToOne(
      Math.max(0, course.allocatedHours - assignedElsewhere)
    );

    return {
      name: course.name,
      examDate: course.examDate,
      difficulty: course.difficulty,
      allocatedHours: course.allocatedHours,
      remaining: deficit,
    };
  });

  const positiveDeficitCourses = remainingCourses.filter(
    (course) => course.remaining > 0
  );

  const pool =
    positiveDeficitCourses.length > 0 ? positiveDeficitCourses : remainingCourses;

  const chosenCourses = chooseTopCourses(pool, 3);
  const splitBlocks = splitHoursAcrossChosenCourses(totalHoursForDay, chosenCourses);

  return splitBlocks.map((block, index) => ({
    day,
    course: block.courseName,
    sessionType: defaultSessionTypes[(sessionSeed + index) % defaultSessionTypes.length],
    hours: block.hours,
  }));
}

function buildStorageKey(
  initialBlocks: StudyBlock[],
  initialCourses: CourseInput[],
  selectedDays: string[],
  plannedTotalHours: number
) {
  const signature = JSON.stringify({
    initialBlocks,
    initialCourses,
    selectedDays,
    plannedTotalHours,
  });

  return `study-planner-edited-schedule:${signature}`;
}

function getCourseColorMap(courseNames: string[]) {
  const sortedNames = [...courseNames].sort((a, b) => a.localeCompare(b));
  const map: Record<
    string,
    { card: string; badge: string; accent: string }
  > = {};

  sortedNames.forEach((name, index) => {
    map[name] = courseColorPalette[index % courseColorPalette.length];
  });

  return map;
}

export default function EditableSchedule({
  initialBlocks,
  initialCourses,
  selectedDays,
  plannedTotalHours,
}: EditableScheduleProps) {
  const storageKey = useMemo(() => {
    return buildStorageKey(
      initialBlocks,
      initialCourses,
      selectedDays,
      plannedTotalHours
    );
  }, [initialBlocks, initialCourses, selectedDays, plannedTotalHours]);

  const [blocks, setBlocks] = useState<StudyBlock[]>(initialBlocks);
  const [courses, setCourses] = useState<CourseInput[]>(initialCourses);
  const [hasLoadedSavedState, setHasLoadedSavedState] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");

  const availableCourses = useMemo(() => {
    return courses.map((course) => course.name).filter(Boolean);
  }, [courses]);

  const courseColorMap = useMemo(() => {
    return getCourseColorMap(availableCourses);
  }, [availableCourses]);

  const currentTotalHours = useMemo(() => {
    return roundToOne(blocks.reduce((sum, block) => sum + block.hours, 0));
  }, [blocks]);

  const hourDifference = useMemo(() => {
    return roundToOne(currentTotalHours - plannedTotalHours);
  }, [currentTotalHours, plannedTotalHours]);

  const groupedByDay = useMemo(() => {
    return selectedDays.map((day) => ({
      day,
      blocks: blocks
        .map((block, index) => ({ ...block, index }))
        .filter((block) => block.day === day),
    }));
  }, [blocks, selectedDays]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);

      if (saved) {
        const parsed = JSON.parse(saved) as {
          blocks?: StudyBlock[];
          courses?: CourseInput[];
        };

        if (parsed?.blocks && Array.isArray(parsed.blocks)) {
          setBlocks(parsed.blocks);
        }

        if (parsed?.courses && Array.isArray(parsed.courses)) {
          setCourses(parsed.courses);
        }
      }
    } catch (error) {
      console.error("Failed to load saved schedule:", error);
    } finally {
      setHasLoadedSavedState(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!hasLoadedSavedState) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          blocks,
          courses,
        })
      );
    } catch (error) {
      console.error("Failed to save schedule:", error);
    }
  }, [blocks, courses, storageKey, hasLoadedSavedState]);

  function updateBlockHours(index: number, newHours: number) {
    if (Number.isNaN(newHours)) return;

    setBlocks((prev) =>
      prev.map((block, i) =>
        i === index
          ? {
              ...block,
              hours: Math.max(0, roundToOne(newHours)),
            }
          : block
      )
    );
  }

  function updateBlockDay(index: number, newDay: string) {
    setBlocks((prev) =>
      prev.map((block, i) =>
        i === index
          ? {
              ...block,
              day: newDay,
            }
          : block
      )
    );
  }

  function updateBlockCourse(index: number, newCourse: string) {
    setBlocks((prev) =>
      prev.map((block, i) =>
        i === index
          ? {
              ...block,
              course: newCourse,
            }
          : block
      )
    );
  }

  function updateBlockSessionType(index: number, newSessionType: string) {
    setBlocks((prev) =>
      prev.map((block, i) =>
        i === index
          ? {
              ...block,
              sessionType: newSessionType,
            }
          : block
      )
    );
  }

  function deleteBlock(index: number) {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  }

  function addBlock(day: string) {
    const fallbackCourse =
      availableCourses.length > 0 ? availableCourses[0] : "New Course";

    const newBlock: StudyBlock = {
      day,
      course: fallbackCourse,
      sessionType: defaultSessionTypes[0],
      hours: 1,
    };

    setBlocks((prev) => [...prev, newBlock]);
  }

  function resetToGeneratedPlan() {
    setBlocks(initialBlocks);
    setCourses(initialCourses);

    try {
      localStorage.removeItem(storageKey);
    } catch (error) {
      console.error("Failed to clear saved schedule:", error);
    }
  }

  function addCourse() {
    const trimmed = newCourseName.trim();

    if (!trimmed) {
      alert("Please enter a course name.");
      return;
    }

    if (
      availableCourses.some(
        (course) => course.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      alert("That course already exists.");
      return;
    }

    setCourses((prev) => [
      ...prev,
      {
        name: trimmed,
        examDate: "",
        difficulty: 3,
      },
    ]);

    setNewCourseName("");
  }

  function renameCourse(oldName: string, newName: string) {
    const trimmed = newName.trim();

    if (!trimmed) return;
    if (trimmed === oldName) return;

    const duplicateExists = availableCourses.some(
      (course) =>
        course !== oldName && course.toLowerCase() === trimmed.toLowerCase()
    );

    if (duplicateExists) {
      alert("A course with that name already exists.");
      return;
    }

    setCourses((prev) =>
      prev.map((course) =>
        course.name === oldName ? { ...course, name: trimmed } : course
      )
    );

    setBlocks((prev) =>
      prev.map((block) =>
        block.course === oldName ? { ...block, course: trimmed } : block
      )
    );
  }

  function updateCourseExamDate(courseName: string, newExamDate: string) {
    setCourses((prev) =>
      prev.map((course) =>
        course.name === courseName ? { ...course, examDate: newExamDate } : course
      )
    );
  }

  function updateCourseDifficulty(courseName: string, newDifficulty: number) {
    setCourses((prev) =>
      prev.map((course) =>
        course.name === courseName
          ? {
              ...course,
              difficulty: Math.min(5, Math.max(1, newDifficulty || 1)),
            }
          : course
      )
    );
  }

  function deleteCourse(courseName: string) {
    const confirmed = window.confirm(
      `Delete "${courseName}" and all of its schedule blocks?`
    );

    if (!confirmed) return;

    setCourses((prev) => prev.filter((course) => course.name !== courseName));
    setBlocks((prev) => prev.filter((block) => block.course !== courseName));
  }

  function autoRebalance() {
    const validCourses = courses.filter((course) => course.name.trim() !== "");

    if (validCourses.length === 0) {
      alert("Please keep at least one course before rebalancing.");
      return;
    }

    const newBlocks = generateStudyPlan(
      validCourses,
      plannedTotalHours,
      selectedDays
    );

    setBlocks(newBlocks);
  }

  function regenerateDay(day: string) {
    const validCourses = courses.filter((course) => course.name.trim() !== "");

    if (validCourses.length === 0) {
      alert("Please keep at least one course before regenerating a day.");
      return;
    }

    const existingDayBlocks = blocks.filter((block) => block.day === day);
    const totalHoursForDay = roundToOne(
      existingDayBlocks.reduce((sum, block) => sum + block.hours, 0)
    );

    const fallbackHours =
      selectedDays.length > 0
        ? roundToOne(plannedTotalHours / selectedDays.length)
        : plannedTotalHours;

    const hoursToUse = totalHoursForDay > 0 ? totalHoursForDay : fallbackHours;
    const seed = Date.now() % defaultSessionTypes.length;

    const regeneratedBlocks = generateSingleDayPlanUsingDeficits(
      validCourses,
      blocks,
      day,
      hoursToUse,
      plannedTotalHours,
      seed
    );

    setBlocks((prev) => {
      const otherDays = prev.filter((block) => block.day !== day);
      return [...otherDays, ...regeneratedBlocks];
    });
  }

  return (
    <div className="mt-8">
      <div className="rounded-2xl bg-slate-100 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Editable Weekly Schedule</h2>
            <p className="mt-2 text-slate-600">
              You can adjust hours, move blocks to another day, change courses,
              change session types, add blocks, delete blocks, and manage courses.
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Changes are automatically saved in your browser on this device.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <button
              type="button"
              onClick={autoRebalance}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
            >
              Auto-Rebalance Schedule
            </button>
            <button
              type="button"
              onClick={resetToGeneratedPlan}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm hover:bg-slate-200"
            >
              Reset to Generated Plan
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-4">
            <p className="text-sm text-slate-500">Planned total</p>
            <p className="text-lg font-semibold">{plannedTotalHours} hours</p>
          </div>

          <div className="rounded-xl bg-white p-4">
            <p className="text-sm text-slate-500">Current edited total</p>
            <p className="text-lg font-semibold">{currentTotalHours} hours</p>
          </div>

          <div className="rounded-xl bg-white p-4">
            <p className="text-sm text-slate-500">Difference</p>
            <p className="text-lg font-semibold">
              {hourDifference > 0 ? "+" : ""}
              {hourDifference} hours
            </p>
          </div>
        </div>

        <p className="mt-3 text-sm text-slate-600">
          {hourDifference === 0
            ? "Your edited schedule matches the planned total."
            : hourDifference > 0
            ? `Your edited schedule is ${hourDifference} hours above the planned total.`
            : `Your edited schedule is ${Math.abs(
                hourDifference
              )} hours below the planned total.`}
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 p-5">
        <h2 className="text-xl font-semibold">Course Management</h2>
        <p className="mt-2 text-slate-600">
          Add new courses, rename them, edit exam dates and difficulty, remove them,
          then click Auto-Rebalance Schedule to rebuild the week.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={newCourseName}
            onChange={(e) => setNewCourseName(e.target.value)}
            placeholder="New course name"
            className="w-full rounded-xl border border-slate-300 px-4 py-3"
          />
          <button
            type="button"
            onClick={addCourse}
            className="rounded-xl bg-slate-900 px-4 py-3 text-white hover:bg-slate-700"
          >
            + Add Course
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {courses.length > 0 ? (
            courses.map((course) => {
              const colors = courseColorMap[course.name] || courseColorPalette[0];

              return (
                <div
                  key={course.name}
                  className={`rounded-xl border p-4 ${colors.card}`}
                >
                  <div className="mb-3">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${colors.badge}`}
                    >
                      {course.name}
                    </span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Course Name
                      </label>
                      <input
                        type="text"
                        defaultValue={course.name}
                        onBlur={(e) => renameCourse(course.name, e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Exam Date
                      </label>
                      <input
                        type="date"
                        value={course.examDate}
                        onChange={(e) =>
                          updateCourseExamDate(course.name, e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Difficulty
                      </label>
                      <select
                        value={course.difficulty}
                        onChange={(e) =>
                          updateCourseDifficulty(course.name, Number(e.target.value))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2"
                      >
                        <option value="1">1 - Very easy</option>
                        <option value="2">2 - Easy</option>
                        <option value="3">3 - Medium</option>
                        <option value="4">4 - Hard</option>
                        <option value="5">5 - Very hard</option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => deleteCourse(course.name)}
                        className="w-full rounded-xl border border-red-200 bg-white px-4 py-2 text-red-600 hover:bg-red-50"
                      >
                        Delete Course
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-slate-500">No courses available.</p>
          )}
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold">Weekly Schedule</h2>

        <div className="mt-4 space-y-4">
          {groupedByDay.map(({ day, blocks: dayBlocks }) => (
            <div key={day} className="rounded-2xl border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">{day}</h3>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => regenerateDay(day)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100"
                  >
                    Regenerate {day}
                  </button>

                  <button
                    type="button"
                    onClick={() => addBlock(day)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
                  >
                    + Add Block
                  </button>
                </div>
              </div>

              {dayBlocks.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {dayBlocks.map((block) => {
                    const colors =
                      courseColorMap[block.course] || courseColorPalette[0];

                    return (
                      <div
                        key={`${day}-${block.index}-${block.course}-${block.sessionType}`}
                        className={`rounded-xl border border-l-4 p-4 ${colors.card} ${colors.accent}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{block.course}</p>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${colors.badge}`}
                          >
                            {block.sessionType}
                          </span>
                        </div>

                        <div className="mt-4 grid gap-4 md:grid-cols-5">
                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Course
                            </label>
                            <select
                              value={block.course}
                              onChange={(e) =>
                                updateBlockCourse(block.index, e.target.value)
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                            >
                              {availableCourses.map((courseName) => (
                                <option key={courseName} value={courseName}>
                                  {courseName}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Session
                            </label>
                            <select
                              value={block.sessionType}
                              onChange={(e) =>
                                updateBlockSessionType(block.index, e.target.value)
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                            >
                              {defaultSessionTypes.map((sessionType) => (
                                <option key={sessionType} value={sessionType}>
                                  {sessionType}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Hours
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={block.hours}
                              onChange={(e) =>
                                updateBlockHours(
                                  block.index,
                                  Number(e.target.value)
                                )
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Day
                            </label>
                            <select
                              value={block.day}
                              onChange={(e) =>
                                updateBlockDay(block.index, e.target.value)
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                            >
                              {selectedDays.map((selectedDay) => (
                                <option key={selectedDay} value={selectedDay}>
                                  {selectedDay}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => deleteBlock(block.index)}
                              className="w-full rounded-xl border border-red-200 bg-white px-4 py-2 text-red-600 hover:bg-red-50"
                            >
                              Delete Block
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-slate-500">No study block assigned.</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}