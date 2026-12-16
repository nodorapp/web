import { queryOptions } from "@tanstack/react-query";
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
