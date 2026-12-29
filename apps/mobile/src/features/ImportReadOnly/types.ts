import type { z } from 'zod'
import type { formSchema } from '@/src/features/ImportReadOnly/schema'
import type { useLazySafesGetOverviewForManyQuery } from '@safe-global/store/gateway/safes'

type LazyQueryResult = ReturnType<typeof useLazySafesGetOverviewForManyQuery>[1]

export type FormValues = z.infer<typeof formSchema> & {
  importedSafeResult?: {
    data: LazyQueryResult['data']
    isFetching: LazyQueryResult['isFetching']
    error: LazyQueryResult['error']
  }
}
