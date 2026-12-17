import { getMultiSendCallOnlyAddress } from './multisend'

const POLYGON = '137'
const ZKSYNC = '324'

const MULTI_SEND_CALL_ONLY = {
  '1.3.0': '0x40A2aCCbd92BCA938b02010E17A5b8929b49130D',
  '1.3.0-zksync': '0xf220D3b4DFb23C4ade8C88E526C1353AbAcbC38F',
  '1.4.1': '0x9641d764fc13c8B624c04430C7356C1C7C8102e2',
  '1.4.1-zksync': '0x0408EF011960d02349d50286D20531229BCef773',
  '1.5.0': '0xA83c336B20401Af773B6219BA5027174338D1836',
}

const SAFE_SINGLETON = {
  '1.1.1': '0x34CfAC646f301356fAa8B21e94227e3583Fe3F5F',
  '1.3.0': '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552',
  '1.3.0-l2': '0x3E5c63644E683549055b9Be8653de26E0B4CD36E',
  '1.3.0-l2-zksync': '0x1727c2c531cf966f902E5927b98490fDFb3b2b70',
  '1.4.1-l2': '0x29fcB43b46531BcA003ddC8FCB67FFE91900C762',
  '1.4.1-l2-zksync': '0x610fcA2e0279Fa1F8C00c8c2F71dF522AD469380',
  '1.5.0-l2': '0xEdd160fEBBD92E350D4D398fb636302fccd67C7e',
}

describe('getMultiSendCallOnlyAddress', () => {
  it.each([
    ['1.3.0', SAFE_SINGLETON['1.3.0'], MULTI_SEND_CALL_ONLY['1.3.0']],
    ['1.3.0+L2', SAFE_SINGLETON['1.3.0-l2'], MULTI_SEND_CALL_ONLY['1.3.0']],
    ['1.1.1', SAFE_SINGLETON['1.1.1'], MULTI_SEND_CALL_ONLY['1.3.0']],
    ['1.4.1+L2', SAFE_SINGLETON['1.4.1-l2'], MULTI_SEND_CALL_ONLY['1.4.1']],
    ['1.5.0+L2', SAFE_SINGLETON['1.5.0-l2'], MULTI_SEND_CALL_ONLY['1.5.0']],
  ])('batches a %s Safe on Polygon through %s', (safeVersion, implementation, expected) => {
    expect(getMultiSendCallOnlyAddress({ chainId: POLYGON, safeVersion, implementation })).toBe(expected)
  })

  it.each([
    ['1.3.0+L2', SAFE_SINGLETON['1.3.0-l2-zksync'], MULTI_SEND_CALL_ONLY['1.3.0-zksync']],
    ['1.3.0+L2', SAFE_SINGLETON['1.3.0-l2'], MULTI_SEND_CALL_ONLY['1.3.0']],
    ['1.4.1+L2', SAFE_SINGLETON['1.4.1-l2-zksync'], MULTI_SEND_CALL_ONLY['1.4.1-zksync']],
    ['1.4.1+L2', SAFE_SINGLETON['1.4.1-l2'], MULTI_SEND_CALL_ONLY['1.4.1']],
  ])('batches a %s Safe with master copy %s on zkSync through %s', (safeVersion, implementation, expected) => {
    expect(getMultiSendCallOnlyAddress({ chainId: ZKSYNC, safeVersion, implementation })).toBe(expected)
  })

  it('throws when the chain has no MultiSendCallOnly for a Safe version before 1.4.1', () => {
    expect(() =>
      getMultiSendCallOnlyAddress({
        chainId: '424242424242',
        safeVersion: '1.3.0',
        implementation: SAFE_SINGLETON['1.3.0'],
      }),
    ).toThrow('No MultiSendCallOnly deployment found for Safe version 1.3.0 on chain 424242424242')
  })

  it('throws for a Safe version without a MultiSendCallOnly release', () => {
    expect(() =>
      getMultiSendCallOnlyAddress({ chainId: POLYGON, safeVersion: '0.1.0', implementation: SAFE_SINGLETON['1.1.1'] }),
    ).toThrow('No MultiSendCallOnly deployment found for Safe version 0.1.0 on chain 137')
  })
})
