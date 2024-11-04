export default function SamplePage() {
  return (
    <div className="container mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">Sample Page</h1>

      <div className="grid gap-6">
        <section className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Welcome</h2>
          <p className="text-gray-600 dark:text-gray-300">
            This is a sample page demonstrating a basic layout structure using Tailwind CSS.
          </p>
        </section>

        <section className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Features</h2>
          <ul className="list-disc list-inside text-gray-600 dark:text-gray-300 space-y-2">
            <li>Responsive design</li>
            <li>Dark mode support</li>
            <li>Clean and modern UI</li>
            <li>Optimized performance</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
