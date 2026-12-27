import type { Metadata } from 'next'
import Link from 'next/link'
import JsonLd from '@/components/JsonLd'

export const metadata: Metadata = {
  title: 'Franchise Directory FAQ — Common Questions Answered',
  description:
    "Answers to common questions about listing your franchise in Ontario, plan pricing, the approval process, franchise disclosure requirements, buyer protection under the Arthur Wishart Act, and more.",
  keywords: ['franchise FAQ Ontario', 'franchise listing questions', 'Arthur Wishart Act FAQ', 'FDD Ontario', 'franchise investment questions Canada'],
  alternates: { canonical: 'https://www.franchiseontario.com/faq' },
  openGraph: {
    title: 'Franchise Directory FAQ — FranchiseOntario.com',
    description: 'Find answers to common questions about franchise listings, pricing plans, Ontario franchise law, and the FDD process.',
    url: 'https://www.franchiseontario.com/faq',
  },
}

const faqs = [
  {
    section: 'Getting Listed',
    items: [
      {
        q: 'How do I add my franchise to the directory?',
        a: 'Choose "List Your Franchise" in the menu, fill in the form and confirm your email address. A Basic listing is free. If your brand is already in the directory, open its page and choose "Claim this listing" instead.',
      },
      {
        q: 'How long does it take for my listing to be approved?',
        a: 'A new brand\'s page goes live as soon as you confirm your email address. If you claim a page that already exists, we may first check that you work for the brand. We email you as soon as that\'s done.',
      },
      {
        q: 'What information do I need to submit a listing?',
        a: 'Your franchise name, category, a short description and your contact details. You can add investment figures, photos, a video, regions and answers to common questions from your dashboard at any time.',
      },
      {
        q: 'Can I update my listing after it goes live?',
        a: 'Yes. Sign in to your brand account and open "Your page". Every plan can change its text, photos, video, figures and regions.',
      },
    ],
  },
  {
    section: 'Plans & Pricing',
    items: [
      {
        q: 'What is the difference between Basic, Premium, and Enterprise?',
        a: 'Basic is free: your page in the directory, a notice when a buyer enquires, and the buyer\'s details for $75 an enquiry. Premium ($79 a month) includes every enquiry, emails you the buyer\'s details and places you above free listings. Enterprise ($199 a month) adds first placement and a dedicated account manager.',
      },
      {
        q: 'What is the Homepage Feature Spotlight?',
        a: 'It puts your brand in the featured row on the homepage for $14.99 a week, on top of any plan. It renews weekly until you cancel it under Billing.',
      },
      {
        q: 'Can I upgrade or cancel my plan at any time?',
        a: 'Yes, under Billing in your dashboard. There is no contract and no cancellation fee.',
      },
      {
        q: 'Are there any setup or hidden fees?',
        a: 'There are no setup fees. On the Basic plan, opening an enquiry costs $75. Prices are in Canadian dollars, and any tax shows before you pay.',
      },
      {
        q: 'What payment methods are accepted?',
        a: 'All major credit cards. Payments go through Stripe, in Canadian dollars.',
      },
    ],
  },
  {
    section: 'For Franchise Investors',
    items: [
      {
        q: 'Are the financial figures on franchise profiles verified?',
        a: 'No. Figures come from the brands themselves or from public sources, and we don\'t check them. Where we don\'t have a figure, the page says to ask the brand. Always confirm figures in the franchise disclosure document before you decide.',
      },
      {
        q: 'What is a Franchise Disclosure Document (FDD)?',
        a: 'A Franchise Disclosure Document (FDD) is a legally required document that franchisors in Ontario must provide to prospective buyers under the Arthur Wishart Act (Franchise Disclosure), 2000. It includes 23 items covering the franchisor\'s history, financial statements, fees, territory, training, and existing franchisee contacts. You must receive the FDD at least 14 days before signing any agreement or paying any money.',
      },
      {
        q: 'How do I contact a franchise listed in the directory?',
        a: 'Open the franchise\'s page and send the enquiry form. The form tells you whether the brand has joined FranchiseOntario. If it has, your enquiry goes to its account. If it hasn\'t, we keep your enquiry, and may tell the brand that a buyer is waiting, without sharing your name or contact details until it joins.',
      },
      {
        q: 'Can I leave a review for a franchise?',
        a: 'Not at the moment, and we don\'t show star ratings.',
      },
    ],
  },
  {
    section: 'Technical & Account',
    items: [
      {
        q: 'How do I reset my account password?',
        a: 'On the Sign In page, click "Forgot Password" and enter your registered email address. You\'ll receive a password reset link within a few minutes. If you don\'t see the email, check your spam or junk folder.',
      },
      {
        q: 'I submitted my franchise listing but haven\'t heard back. What should I do?',
        a: 'If you haven\'t received a confirmation email within 24 hours of submitting, please check your spam folder first. If still no response, submit a support ticket through our Support page and our team will follow up within one business day.',
      },
      {
        q: 'How do I report inaccurate information on a listing?',
        a: 'Use the Support page to submit a report. Include the franchise name and what information appears to be inaccurate. Our team reviews all reports within 2 business days.',
      },
      {
        q: 'Is my personal and payment information secure?',
        a: 'Yes. All payments are processed through Stripe, a PCI-DSS Level 1 certified payment processor. We never store your credit card details on our servers. Account data is encrypted in transit and at rest.',
      },
    ],
  },
]

export default function FAQPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.flatMap((section) =>
      section.items.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      }))
    ),
  }
  return (
    <div className="min-h-screen bg-gray-50">
      <JsonLd data={faqSchema} />
      {/* Header */}
      <div className="bg-white border-b border-gray-100 py-14 text-center">
        <div className="max-w-2xl mx-auto px-4">
          <div className="text-4xl mb-4">❓</div>
          <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-3">
            Frequently Asked Questions
          </h1>
          <p className="text-gray-500 text-sm">
            Everything you need to know about listing your franchise in Ontario and across Canada, and using FranchiseOntario.com.
            Can't find your answer?{' '}
            <Link href="/support" className="text-red-600 hover:text-red-700 underline">
              Submit a support ticket
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Quick jump */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-8 flex flex-wrap gap-2 justify-center">
          {faqs.map((section) => (
            <a
              key={section.section}
              href={`#${section.section.replace(/\s+/g, '-').toLowerCase()}`}
              className="px-4 py-1.5 bg-gray-100 hover:bg-red-100 hover:text-red-700 text-gray-600 text-sm font-medium rounded-full transition-all"
            >
              {section.section}
            </a>
          ))}
        </div>

        {/* FAQ sections */}
        <div className="space-y-10">
          {faqs.map((section) => (
            <div key={section.section} id={section.section.replace(/\s+/g, '-').toLowerCase()}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-1 h-7 rounded-full bg-red-600" />
                <h2 className="text-xl font-black text-gray-900">{section.section}</h2>
              </div>
              <div className="space-y-3">
                {section.items.map((item) => (
                  <details key={item.q} className="group bg-white rounded-xl border border-gray-200 shadow-sm">
                    <summary className="flex items-center justify-between px-5 py-4 cursor-pointer font-semibold text-sm text-gray-900 hover:text-red-600 transition-colors list-none">
                      <span>{item.q}</span>
                      <span className="text-gray-400 group-open:rotate-180 transition-transform duration-200 text-lg ml-4 shrink-0">▾</span>
                    </summary>
                    <div className="px-5 pb-5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-4">
                      {item.a}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Still need help */}
        <div className="mt-12 bg-red-600 rounded-2xl p-8 text-center text-white">
          <div className="text-3xl mb-3">💬</div>
          <h2 className="text-xl font-black mb-2 text-white">Still have a question?</h2>
          <p className="text-red-100 text-sm mb-5 max-w-md mx-auto">
            Our support team is here to help. Submit a ticket and we'll get back to you within one business day.
          </p>
          <Link
            href="/support"
            className="inline-flex items-center gap-2 bg-white text-red-600 font-bold px-6 py-2.5 rounded-xl text-sm hover:bg-red-50 transition-colors"
          >
            Submit a Support Ticket →
          </Link>
        </div>
      </div>
    </div>
  )
}
