import { cgwApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

export const { useReportsGetReportsV1Query, useReportsGetReportV1Query, useLazyReportsGetStatementV1Query } =
  cgwApi.enhanceEndpoints({
    addTagTypes: ['WorkspaceReports'],
    endpoints: {
      // Their own tag, so other Workspace changes do not spend the per-Workspace reports rate limit
      reportsGetReportsV1: { providesTags: ['WorkspaceReports'] },
      reportsGetReportV1: { providesTags: ['WorkspaceReports'] },
      reportsGetStatementV1: { providesTags: ['WorkspaceReports'] },
      // Reports are in the Workspace currency
      spaceSettingsUpdateV1: { invalidatesTags: ['spaces', 'WorkspaceReports'] },
      // A Safe added or removed changes the totals
      spaceSafesCreateV1: { invalidatesTags: ['spaces', 'WorkspaceReports'] },
      spaceSafesDeleteV1: { invalidatesTags: ['spaces', 'WorkspaceReports'] },
    },
  })
