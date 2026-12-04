/** Saves `csv` as a file named `fileName` through a temporary download link. */
export const downloadCsv = (fileName: string, csv: string): void => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  Object.assign(link, { download: fileName, href: window.URL.createObjectURL(blob) })
  link.click()
  window.URL.revokeObjectURL(link.href)
}
