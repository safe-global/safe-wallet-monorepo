import type { z } from 'zod'
import type { formSchema } from '@/src/features/Signer/schema'

export type FormValues = z.infer<typeof formSchema>
