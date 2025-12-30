// Utility for generating a unique suffix for filenames, document names, etc.

export function generateUniqueSuffix(): number {
  return Math.floor(Math.random() * 1000000)
}
