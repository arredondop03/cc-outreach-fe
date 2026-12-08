import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'

import { api } from '@/lib/api'
import type { Company } from '@/lib/types'
import CompanyDetailPage from '@/pages/CompanyDetailPage'

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))

const company: Company = {
  id: '1',
  createdAt: '2026-01-01T00:00:00Z',
  name: 'Acme',
  domain: 'acme.com',
  summary: 'Makes anvils',
  logoUrl: null,
  jobPostUrl: 'https://acme.com/jobs/1',
  role: 'fe',
  status: 'active',
  linkedinUrl: 'https://linkedin.com/company/acme',
}

function renderPage(companyToShow: Company = company) {
  vi.mocked(api.get).mockResolvedValue({ data: companyToShow })

  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/companies/1']}>
        <Routes>
          <Route path="/companies/:id" element={<CompanyDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe('CompanyDetailPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('hides the archive button for archived companies', async () => {
    renderPage({ ...company, status: 'archived' })

    await screen.findByRole('link', { name: 'Acme' })

    expect(screen.queryByRole('button', { name: 'Archive company' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit company' })).toBeInTheDocument()
  })

  it('archives the company through the API when the archive button is clicked', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    const user = renderPage()

    await user.click(await screen.findByRole('button', { name: 'Archive company' }))

    expect(api.post).toHaveBeenCalledWith('/companies/1/archive')
  })

  it('shows the error when archiving fails', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('Cannot archive'))
    const user = renderPage()

    await user.click(await screen.findByRole('button', { name: 'Archive company' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot archive')
  })

  it('opens the edit drawer prefilled with the company', async () => {
    const user = renderPage()

    await user.click(await screen.findByRole('button', { name: 'Edit company' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Acme')
  })

  it('shows the company with its hiring link and summary', async () => {
    renderPage()

    expect(await screen.findByRole('link', { name: 'Acme' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Hiring' })).toHaveAttribute('href', company.jobPostUrl)
    expect(screen.getByText('Makes anvils')).toBeInTheDocument()
  })
})
