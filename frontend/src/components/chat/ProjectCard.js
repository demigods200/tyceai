export default function ProjectCard({ projectName, title, clientName }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-md hover:shadow-lg transition-shadow min-w-[280px] max-w-[400px] w-full">
      <div className="flex flex-col justify-between h-full gap-3">
        {/* Project Name */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 leading-tight">{projectName}</h3>
        </div>

        {/* Title */}
        <div className="flex-1">
          <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">{title}</p>
        </div>

        {/* Client Name */}
        <div className="flex justify-between items-center border-t border-gray-100 dark:border-gray-700 pt-3">
          <span className="text-sm text-gray-600 dark:text-gray-400">{clientName}</span>
        </div>
      </div>
    </div>
  )
}
