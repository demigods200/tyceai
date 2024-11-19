export default function ProjectCard({ name, description, amount, duration, margin, companyName }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-md hover:shadow-lg transition-shadow min-w-[280px] max-w-[400px] w-full">
      <div className="flex flex-col justify-between h-full gap-3">
        {/* Title and Description */}
        <div className="flex-1">
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 leading-tight mb-1">
            {name}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
            {description}
          </p>
        </div>

        {/* Amount and Margin */}
        <div className="flex justify-between items-center border-t border-gray-100 dark:border-gray-700 pt-3">
          <div>
            <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
              ${(amount/1000).toFixed(0)}K
            </span>
          </div>
          <div>
            <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
              {margin}% Margin
            </span>
          </div>
        </div>

        {/* Duration and Company */}
        <div className="flex justify-between items-center border-t border-gray-100 dark:border-gray-700 pt-3">
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {duration} weeks
          </span>
          <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {companyName}
          </span>
        </div>
      </div>
    </div>
  )
}