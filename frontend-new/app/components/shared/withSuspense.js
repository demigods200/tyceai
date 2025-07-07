"use client"

import { Suspense } from "react"

export function withSuspense(Component, LoadingComponent = () => <div>Loading...</div>) {
  return function WithSuspenseWrapper(props) {
    return (
      <Suspense fallback={<LoadingComponent />}>
        <Component {...props} />
      </Suspense>
    )
  }
}
