import { faker } from '@faker-js/faker'

export const mockConfigurationRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })
