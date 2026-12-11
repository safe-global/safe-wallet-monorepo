import { getSummaryStatus } from './status'

describe('getSummaryStatus', () => {
  it('has no chip for a fully signed transaction behind the next nonce', () => {
    expect(getSummaryStatus({ status: 'blocked', nonce: 5, nextNonce: 4, missing: 0 })).toBeUndefined()
  })

  it('has no chip for a transaction waiting on others behind the next nonce', () => {
    expect(getSummaryStatus({ status: 'waiting', nonce: 5, nextNonce: 4, missing: 1 })).toBeUndefined()
  })

  it('says it waits on others when it is next in line', () => {
    expect(
      getSummaryStatus({ status: 'waiting', nonce: 4, nextNonce: 4, missing: 2, waitingOn: ['Ana', 'Max'] }),
    ).toEqual({ label: 'Waiting on others', tone: 'warning', hint: 'Waiting on Ana and Max.' })
  })

  it('says it is ready to execute', () => {
    expect(getSummaryStatus({ status: 'execute', nonce: 4, nextNonce: 4, missing: 0 })).toEqual({
      label: 'Ready to execute',
      tone: 'success',
      hint: 'Fully signed and next in line. Execute it.',
    })
  })

  it('says it is ready to sign when it is next in line', () => {
    expect(getSummaryStatus({ status: 'sign', nonce: 4, nextNonce: 4, missing: 1 })).toEqual({
      label: 'Ready to sign',
      tone: 'success',
      hint: 'Yours is the last signature needed.',
    })
  })

  it('says the user can sign ahead when it is behind the next nonce', () => {
    expect(getSummaryStatus({ status: 'sign', nonce: 6, nextNonce: 4, missing: 2 })).toEqual({
      label: 'Sign ahead',
      tone: 'success',
      hint: 'Executes after #4. You can sign this now.',
    })
  })

  it('treats a transaction without a nonce as not behind', () => {
    expect(getSummaryStatus({ status: 'waiting', nextNonce: 4, missing: 1 })).toEqual({
      label: 'Waiting on others',
      tone: 'warning',
      hint: 'Waiting on 1 more signature.',
    })
  })

  it('treats a transaction as not behind when the next nonce is unknown', () => {
    expect(getSummaryStatus({ status: 'waiting', nonce: 9, missing: 0 })).toEqual({
      label: 'Waiting on others',
      tone: 'warning',
      hint: 'Fully signed.',
    })
  })
})
