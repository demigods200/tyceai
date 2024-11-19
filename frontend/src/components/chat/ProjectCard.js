export default function ProjectCard({ name, description, amount, duration, margin, companyName }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-md">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-lg">{name}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-300">{companyName}</p>
        </div>
        <div className="text-right">
          <p className="font-medium">${amount.toLocaleString()}</p>
          <p className="text-sm text-gray-500">{margin}% margin</p>
        </div>
      </div>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{description}</p>
      <p className="mt-2 text-sm text-gray-500">{duration} weeks</p>
    </div>
  )
}