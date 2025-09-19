export function throttle<T extends (...args: any) => any>(fn: T, delay: number) {
  let lastTime = 0
  return function (...args: Parameters<T>) {
    let now = Date.now()
    if (now - lastTime >= delay) {
      // @ts-ignore-error this type
      let val = fn.apply(this, args)
      lastTime = now
      return val
    }
  }
}

export function debounce<T extends (...args: any) => any>(fn: T, delay: number) {
  let timeout: NodeJS.Timeout
  return function (...args: Parameters<T>) {
    clearTimeout(timeout)
    timeout = setTimeout(() => {
      // @ts-ignore-error this type
      fn.apply(this, args)
    }, delay)
  }
}
