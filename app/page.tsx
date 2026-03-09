import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center">
      <div className="max-w-3xl text-center px-6">
        <h1 className="text-5xl font-bold mb-6">
          AI Study Planner
        </h1>

        <p className="text-lg text-gray-600 mb-10">
          Enter your courses and exam dates and generate a personalized study
          schedule in seconds.
        </p>

        <Link
          href="/planner"
          className="bg-black text-white px-6 py-3 rounded-xl hover:bg-gray-800"
        >
          Create Study Plan
        </Link>
      </div>
    </main>
  );
}