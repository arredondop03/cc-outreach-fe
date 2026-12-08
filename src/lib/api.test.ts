import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

import { api } from '@/lib/api'

function failWith(status: number | undefined, data?: unknown) {
  api.defaults.adapter = vi.fn<AxiosAdapter>(async (config: InternalAxiosRequestConfig) => {
    const response =
      status === undefined
        ? undefined
        : { status, data, statusText: '', headers: {}, config }
    throw new AxiosError('Request failed', undefined, config, undefined, response)
  })
}

describe('api response interceptor', () => {
  const assign = vi.fn()
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    assign.mockReset()
    vi.stubGlobal('location', { ...window.location, assign })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    api.defaults.adapter = originalAdapter
  })

  it('redirects to /login on a 401', async () => {
    failWith(401, { error: { message: 'Unauthorized' } })

    await expect(api.get('/companies')).rejects.toThrow('Unauthorized')

    expect(assign).toHaveBeenCalledWith('/login')
  })

  it('does not redirect on other errors', async () => {
    failWith(500, { error: { message: 'Server exploded' } })

    await expect(api.get('/companies')).rejects.toThrow('Server exploded')

    expect(assign).not.toHaveBeenCalled()
  })

  it('turns an API error body into an Error with the message', async () => {
    failWith(400, { error: { message: 'Invalid company' } })

    const error = await api.get('/companies').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(AxiosError)
    expect((error as Error).message).toBe('Invalid company')
  })

  it('appends the JSON details to the message when present', async () => {
    failWith(400, { error: { message: 'Validation failed', details: { name: 'required' } } })

    await expect(api.get('/companies')).rejects.toThrow('Validation failed: {"name":"required"}')
  })

  it('passes a network error through unchanged', async () => {
    failWith(undefined)

    const error = await api.get('/companies').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(AxiosError)
    expect((error as AxiosError).message).toBe('Request failed')
    expect(assign).not.toHaveBeenCalled()
  })
})
