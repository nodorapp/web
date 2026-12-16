import { type RouteConfig, index, route } from "@react-router/dev/routes";

// Route names and shapes mirror mobile's AppRoutes (lib/core/router/app_router.dart)
// so both clients talk about the same screens with the same words. Project/org
// scoping in the path (ADR-0040) lands in Phase 2 — this is the Phase 0 skeleton.
export default [
  index("routes/home.tsx"),
  route("login", "routes/login.tsx"),
  route("organizations", "routes/organizations.tsx"),
  route("projects/:projectId", "routes/project-detail.tsx"),
] satisfies RouteConfig;
