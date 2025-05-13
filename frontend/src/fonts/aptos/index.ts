import localFont from "next/font/local"

export const aptos = localFont({
  src: [
    { path: "./Aptos-Black-Italic.ttf", weight: "900", style: "italic" },
    { path: "./Aptos-Black.ttf", weight: "900", style: "normal" },
    { path: "./Aptos-Bold-Italic.ttf", weight: "700", style: "italic" },
    { path: "./Aptos-Bold.ttf", weight: "700", style: "normal" },
    { path: "./Aptos-ExtraBold-Italic.ttf", weight: "800", style: "italic" },
    { path: "./Aptos-ExtraBold.ttf", weight: "800", style: "normal" },
    { path: "./Aptos-Italic.ttf", weight: "400", style: "italic" },
    { path: "./Aptos-Light-Italic.ttf", weight: "300", style: "italic" },
    { path: "./Aptos-Light.ttf", weight: "300", style: "normal" },
    { path: "./Aptos-SemiBold-Italic.ttf", weight: "600", style: "italic" },
    { path: "./Aptos-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./Aptos.ttf", weight: "400", style: "normal" },
  ],
  preload: true,
  display: "swap", // or 'auto', 'block', 'fallback', etc.
})

export default aptos
