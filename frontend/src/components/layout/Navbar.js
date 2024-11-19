export default function Navbar({ title }) {
  return (
    <nav className="flex items-center h-14 bg-navbar border-b">
      <div className="w-full flex items-center justify-center px-4">
        <h1 className="text-xl font-semibold">{title}</h1>
      </div>
    </nav>
  )
}
