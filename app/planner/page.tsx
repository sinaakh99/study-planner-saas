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

export default function PlannerPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    course1: "",
    examDate1: "",
    difficulty1: "3",
    course2: "",
    examDate2: "",
    difficulty2: "3",
    hoursPerWeek: "",
    selectedDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleDayToggle(day: string) {
    setFormData((prev) => {
      const alreadySelected = prev.selectedDays.includes(day);

      if (alreadySelected) {
        return {
          ...prev,
          selectedDays:
            prev.selectedDays.length > 1
              ? prev.selectedDays.filter((d) => d !== day)
              : prev.selectedDays,
        };
      }

      return {
        ...prev,
        selectedDays: [...prev.selectedDays, day],
      };
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const query = new URLSearchParams({
      course1: formData.course1,
      examDate1: formData.examDate1,
      difficulty1: formData.difficulty1,
      course2: formData.course2,
      examDate2: formData.examDate2,
      difficulty2: formData.difficulty2,
      hoursPerWeek: formData.hoursPerWeek,
      selectedDays: formData.selectedDays.join(","),
    });

    router.push(`/results?${query.toString()}`);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold">Create your study plan</h1>
        <p className="mt-2 text-slate-600">
          Add up to 2 courses and generate a weekly study schedule.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-8">
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Course 1</h2>

            <div>
              <label className="mb-2 block text-sm font-medium">Course Name</label>
              <input
                type="text"
                name="course1"
                value={formData.course1}
                onChange={handleChange}
                placeholder="e.g. Biology 101"
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Exam Date</label>
              <input
                type="date"
                name="examDate1"
                value={formData.examDate1}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Difficulty</label>
              <select
                name="difficulty1"
                value={formData.difficulty1}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
              >
                <option value="1">1 - Very easy</option>
                <option value="2">2 - Easy</option>
                <option value="3">3 - Medium</option>
                <option value="4">4 - Hard</option>
                <option value="5">5 - Very hard</option>
              </select>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Course 2 (Optional)</h2>

            <div>
              <label className="mb-2 block text-sm font-medium">Course Name</label>
              <input
                type="text"
                name="course2"
                value={formData.course2}
                onChange={handleChange}
                placeholder="e.g. Chemistry 101"
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Exam Date</label>
              <input
                type="date"
                name="examDate2"
                value={formData.examDate2}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Difficulty</label>
              <select
                name="difficulty2"
                value={formData.difficulty2}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-4 py-3"
              >
                <option value="1">1 - Very easy</option>
                <option value="2">2 - Easy</option>
                <option value="3">3 - Medium</option>
                <option value="4">4 - Hard</option>
                <option value="5">5 - Very hard</option>
              </select>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Availability</h2>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Hours Available Per Week
              </label>
              <input
                type="number"
                name="hoursPerWeek"
                value={formData.hoursPerWeek}
                onChange={handleChange}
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
                      checked={formData.selectedDays.includes(day)}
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