import Link from "next/link"

export default function Page() {
  return (
    <ul>
      <li>
        <Link href="/chats/1">Chat 1</Link>
      </li>
      <li>
        <Link href="/chats/2">Chat 2</Link>
      </li>
      <li>
        <Link href="/chats/3">Chat 3</Link>
      </li>
    </ul>
  )
}
