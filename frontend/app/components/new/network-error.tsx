import TyceIcon from "../icons/tyce-icon"
import { Button } from "../ui/button"

export default function NetworkError() {
  return (
    <main>
      <div className="flex flex-col items-center justify-center gap-3 focus-visible:outline-none h-dvh">
        <Button size="icon" className="size-10 mb-12 bg-primary [&_svg]:scale-140 pointer-events-none scale-200">
          <TyceIcon fill="white" />
        </Button>
        <b className="font-semibold text-2xl">No Internet Connection</b>
        <p className="font-light text-2xl text-center">
          You don’t seem to be connected to the internet.
          <br />
          Please check your connection and refresh Tyce.
        </p>
        <Button variant="primary" className="px-3 py-2 mt-8" onClick={() => window.location.reload()}>
          Refresh Tyce
        </Button>
      </div>
    </main>
  )
}
