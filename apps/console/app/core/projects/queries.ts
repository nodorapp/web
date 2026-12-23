import { queryOptions } from "@tanstack/react-query";
import { listMyProjectPermissions } from "../rbac/permissions-api";
import { listAssignableProjectRoles } from "../rbac/roles-api";
import { listProjectCategories } from "./categories-api";
import { listDocuments } from "./documents-api";
import { listProjectMembers } from "./members-api";
import { listProgressSnapshots } from "./progress-api";
import { getProject, listDeletedProjects, listProjects } from "./projects-api";

export const projectsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "projects"] as const,
    queryFn: () => listProjects(organizationId),
  });

export const deletedProjectsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "projects", "deleted"] as const,
    queryFn: () => listDeletedProjects(organizationId),
  });

export const projectQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId] as const,
    queryFn: () => getProject(projectId),
  });

export const projectMembersQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "members"] as const,
    queryFn: () => listProjectMembers(projectId),
  });

export const assignableProjectRolesQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "roles", "assignable"] as const,
    queryFn: () => listAssignableProjectRoles(projectId),
  });

export const myProjectPermissionsQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "permissions", "mine"] as const,
    queryFn: () => listMyProjectPermissions(projectId),
  });

export const projectProgressQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "progress"] as const,
    queryFn: () => listProgressSnapshots(projectId),
  });

export const projectDocumentsQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "documents"] as const,
    queryFn: () => listDocuments(projectId),
  });

export const projectCategoriesQuery = () =>
  queryOptions({
    queryKey: ["project-categories"] as const,
    queryFn: () => listProjectCategories(),
  });
