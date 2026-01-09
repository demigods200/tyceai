import { index, layout, route, type RouteConfig } from "@react-router/dev/routes"

export default [
  layout("routes/layout.tsx", [
    index("routes/index.tsx"),
    route("/files/*", "routes/files.tsx"),
    route("/profile", "routes/profile.tsx"),
    route("/tabular-review", "routes/tabular-review.tsx"),
    route("/tenders", "routes/tenders.tsx"),
    route("/workspace", "routes/workspace.tsx"),
  ]),

  layout("routes/auth/layout.tsx", [
    route("/forgot", "routes/auth/forgot-password.tsx"),
    route("/reset", "routes/auth/reset-password.tsx"),
    route("/signin", "routes/auth/signin.tsx"),
    route("/signup", "routes/auth/signup.tsx"),
    route("/verify", "routes/auth/verify-email.tsx"),
  ]),
] satisfies RouteConfig
