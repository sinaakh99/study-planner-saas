"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const availableDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

type CourseForm = {
  id: number;
  name: string;
  examDate: string;
  difficulty: string;
};

export default function PlannerPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<CourseForm[]>([
    {
      id: 1,
      name: "",
      examDate: "",
      difficulty: "3",
    },
  ]);

  const [hoursPerWeek, setHoursPerWeek] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ]);

  function updateCourse(
    id: number,
    field: keyof Omit<CourseForm, "id">,
    value: string
  ) {
    setCourses((prev) =>
      prev.map((course) =>
        course.id === id ? { ...course, [field]: value } : course
      )
    );
  }

  function addCourse() {
    setCourses((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: "",
        examDate: "",
        difficulty: "3",
      },
    ]);
  }

  function removeCourse(id: number) {
    setCourses((prev) => {
      if (prev.length === 1) return prev;
      return prev.filter((course) => course.id !== id);
    });
  }

  function handleDayToggle(day: string) {
    setSelectedDays((prev) => {
      const alreadySelected = prev.includes(day);

      if (alreadySelected) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }

      return [...prev, day];
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const validCourses = courses.filter((course) => course.name.trim() !== "");

    if (validCourses.length === 0) {
      alert("Please add at least one course.");
      return;
    }

    const query = new URLSearchParams();
    query.set("hoursPerWeek", hoursPerWeek);
    query.set("selectedDays", selectedDays.join(","));

    validCourses.forEach((course, index) => {
      query.set(`course${index + 1}`, course.name);
      query.set(`examDate${index + 1}`, course.examDate);
      query.set(`difficulty${index + 1}`, course.difficulty);
    });

    router.push(`/results?${query.toString()}`);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold">Create your study plan</h1>
        <p className="mt-2 text-slate-600">
          Add as many courses as you want and generate a weekly study schedule.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-8">
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Courses</h2>
              <button
                type="button"
                onClick={addCourse}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
              >
                + Add Course
              </button>
            </div>

            {courses.map((course, index) => (
              <div
                key={course.id}
                className="rounded-2xl border border-slate-200 p-5"
              >
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Course {index + 1}</h3>
                  {courses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCourse(course.id)}
                      className="rounded-lg border border-red-200 px-3 py-1 text-sm text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Course Name
                    </label>
                    <input
                      type="text"
                      value={course.name}
                      onChange={(e) =>
                        updateCourse(course.id, "name", e.target.value)
                      }
                      placeholder="e.g. Biology 101"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3"
                      required={index === 0}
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
                        updateCourse(course.id, "examDate", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-3"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Difficulty
                    </label>
                    <select
                      value={course.difficulty}
                      onChange={(e) =>
                        updateCourse(course.id, "difficulty", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-3"
                    >
                      <option value="1">1 - Very easy</option>
                      <option value="2">2 - Easy</option>
                      <option value="3">3 - Medium</option>
                      <option value="4">4 - Hard</option>
                      <option value="5">5 - Very hard</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Availability</h2>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Hours Available Per Week
              </label>
              <input
                type="number"
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(e.target.value)}
                placeholder="e.g. 10"
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
                required
              />
            </div>

            <div>
              <label className="mb-3 block text-sm font-medium">
                Days Available to Study
              </label>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {availableDays.map((day) => (
                  <label
                    key={day}
                    className="flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-3"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDays.includes(day)}
                      onChange={() => handleDayToggle(day)}
                      className="h-4 w-4"
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Select at least one day.
              </p>
            </div>
          </section>

          <button
            type="submit"
            className="w-full rounded-xl bg-black px-6 py-3 text-white hover:bg-gray-800"
          >
            Generate Plan
          </button>
        </form>
      </div>
    </main>
  );
}