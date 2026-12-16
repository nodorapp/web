import { queryOptions } from "@tanstack/react-query";
import { getCheckReport, listCheckReports } from "./checkreports-api";
import { getTemplate, listTemplates } from "./templates-api";

export const checklistTemplatesQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "checklist-templates"] as const,
    queryFn: () => listTemplates(organizationId),
  });

export const checklistTemplateQuery = (templateId: string) =>
  queryOptions({
    queryKey: ["checklist-templates", templateId] as const,
    queryFn: () => getTemplate(templateId),
  });

export const checkReportsQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "checkreports"] as const,
    queryFn: () => listCheckReports(projectId),
  });

export const checkReportQuery = (checkReportId: string) =>
  queryOptions({
    queryKey: ["checkreports", checkReportId] as const,
    queryFn: () => getCheckReport(checkReportId),
  });
