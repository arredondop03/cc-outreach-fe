import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import CompanyFormSheet from '@/components/CompanyFormSheet'
import { api } from '@/lib/api'
import type { Company } from '@/lib/types'

vi.mock('@/lib/api', () => ({ api: { post: vi.fn(), patch: vi.fn() } }))

const company: Company = {
  id: '7',
  createdAt: '2026-01-01T00:00:00Z',
  name: 'Acme',
  domain: 'acme.com',
  summary: 'Makes anvils',
  logoUrl: null,
  jobPostUrl: null,
  role: 'fs',
  status: 'active',
  linkedinUrl: 'https://linkedin.com/company/acme',
}

function renderSheet(companyToEdit?: Company) {
  const queryClient = new QueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
  render(
    <QueryClientProvider client={queryClient}>
      <CompanyFormSheet company={companyToEdit} />
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), invalidateQueries }
}

async function openSheet(user: ReturnType<typeof userEvent.setup>, triggerName: string) {
  await user.click(screen.getByRole('button', { name: triggerName }))
  await screen.findByRole('dialog')
}

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Name'), 'Globex')
  await user.type(screen.getByLabelText('Domain'), 'globex.com')
  await user.type(screen.getByLabelText('LinkedIn URL'), 'https://linkedin.com/company/globex')
}

describe('CompanyFormSheet', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('create mode', () => {
    it('opens an empty "New company" form', async () => {
      const { user } = renderSheet()

      await openSheet(user, 'New company')

      expect(screen.getByRole('heading', { name: 'New company' })).toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toHaveValue('')
      expect(screen.getByLabelText('LinkedIn URL')).toHaveValue('')
    })

    it('shows validation errors and does not call the API for an empty form', async () => {
      const { user } = renderSheet()
      await openSheet(user, 'New company')

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
      expect(screen.getByText('Enter a domain.')).toBeInTheDocument()
      expect(screen.getByText('Enter a valid URL.')).toBeInTheDocument()
      expect(api.post).not.toHaveBeenCalled()
    })

    it('rejects whitespace-only names', async () => {
      const { user } = renderSheet()
      await openSheet(user, 'New company')

      await user.type(screen.getByLabelText('Name'), '   ')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    })

    it('shows an error for an invalid optional URL', async () => {
      const { user } = renderSheet()
      await openSheet(user, 'New company')
      await fillRequiredFields(user)

      await user.type(screen.getByLabelText('Job post URL'), 'not a url')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Enter a valid URL.')).toBeInTheDocument()
      expect(api.post).not.toHaveBeenCalled()
    })

    it('posts empty optional fields as null, invalidates companies and closes the drawer', async () => {
      vi.mocked(api.post).mockResolvedValue({ data: {} })
      const { user, invalidateQueries } = renderSheet()
      await openSheet(user, 'New company')
      await fillRequiredFields(user)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(api.post).toHaveBeenCalledWith('/companies', {
        name: 'Globex',
        domain: 'globex.com',
        summary: null,
        logoUrl: null,
        jobPostUrl: null,
        linkedinUrl: 'https://linkedin.com/company/globex',
        role: 'fe',
        status: 'new',
      })
      expect(api.patch).not.toHaveBeenCalled()
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['companies'] })
    })

    it('shows the server error message and keeps the drawer open', async () => {
      vi.mocked(api.post).mockRejectedValue(new Error('Domain already exists'))
      const { user, invalidateQueries } = renderSheet()
      await openSheet(user, 'New company')
      await fillRequiredFields(user)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Domain already exists')).toBeInTheDocument()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(invalidateQueries).not.toHaveBeenCalled()
    })

    it('shows a generic message when the failure is not an Error', async () => {
      vi.mocked(api.post).mockRejectedValue('boom')
      const { user } = renderSheet()
      await openSheet(user, 'New company')
      await fillRequiredFields(user)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Could not save. Please try again.')).toBeInTheDocument()
    })
  })

  describe('logo preview', () => {
    it('shows a preview for a valid logo URL and hides it otherwise', async () => {
      const { user } = renderSheet()
      await openSheet(user, 'New company')
      const logoInput = screen.getByLabelText('Logo URL')

      await user.type(logoInput, 'not-a-url')
      expect(screen.queryByRole('img', { name: 'Logo preview' })).not.toBeInTheDocument()

      await user.clear(logoInput)
      await user.type(logoInput, 'https://acme.com/logo.png')
      expect(screen.getByRole('img', { name: 'Logo preview' })).toHaveAttribute(
        'src',
        'https://acme.com/logo.png',
      )
    })
  })

  describe('edit mode', () => {
    it('opens prefilled with the company values', async () => {
      const { user } = renderSheet(company)

      await openSheet(user, 'Edit company')

      expect(screen.getByRole('heading', { name: 'Edit company' })).toBeInTheDocument()
      expect(screen.getByText('Changes are saved to Acme.')).toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toHaveValue('Acme')
      expect(screen.getByLabelText('Domain')).toHaveValue('acme.com')
      expect(screen.getByLabelText('Summary')).toHaveValue('Makes anvils')
      expect(screen.getByLabelText('Logo URL')).toHaveValue('')
    })

    it('patches the company with the edited values and null for cleared optional fields', async () => {
      vi.mocked(api.patch).mockResolvedValue({ data: {} })
      const { user, invalidateQueries } = renderSheet(company)
      await openSheet(user, 'Edit company')

      await user.clear(screen.getByLabelText('Name'))
      await user.type(screen.getByLabelText('Name'), 'Acme Corp')
      await user.clear(screen.getByLabelText('Summary'))
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(api.patch).toHaveBeenCalledWith('/companies/7', {
        name: 'Acme Corp',
        domain: 'acme.com',
        summary: null,
        logoUrl: null,
        jobPostUrl: null,
        linkedinUrl: company.linkedinUrl,
        role: 'fs',
        status: 'active',
      })
      expect(api.post).not.toHaveBeenCalled()
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['companies'] })
    })

    it('discards unsaved edits when the drawer is reopened', async () => {
      const { user } = renderSheet(company)
      await openSheet(user, 'Edit company')
      await user.type(screen.getByLabelText('Name'), ' Changed')
      await user.keyboard('{Escape}')
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

      await openSheet(user, 'Edit company')

      expect(screen.getByLabelText('Name')).toHaveValue('Acme')
    })
  })
})
