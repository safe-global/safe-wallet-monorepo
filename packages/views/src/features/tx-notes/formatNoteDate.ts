import { format } from 'date-fns'

/** "11 Nov, 09:40", as in the Workspace queue */
export const formatNoteDate = (timestamp: number): string => format(timestamp, 'd MMM, HH:mm')
