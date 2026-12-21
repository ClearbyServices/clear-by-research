import ServiceDetailPage, {
  generateMetadata as generateServiceMetadata,
} from "@/app/services/[slug]/page";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SLUG = "phd-thesis-writing-services";
const PAGE_URL = `https://www.clearbyresearch.com/services/${SLUG}`;

const phdThesisJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfessionalService",
      "@id": "https://www.clearbyresearch.com/#organization",
      name: "Clearby Research",
      legalName: "E-Clearby Research Consulting Pvt. Ltd.",
      url: "https://www.clearbyresearch.com/",
      email: "contact@clearbyresearch.com",
      telephone: "+91-7020112146",
      address: {
        "@type": "PostalAddress",
        streetAddress:
          "VJ Indilife Sus-Pashan Road, Vardayani Society, Sutarwadi, Pashan",
        addressLocality: "Pune",
        addressRegion: "Maharashtra",
        postalCode: "411021",
        addressCountry: "IN",
      },
      areaServed: [
        { "@type": "City", "name": "Pune" },
        { "@type": "City", "name": "Mumbai" },
        { "@type": "City", "name": "Nashik" },
        { "@type": "City", "name": "Kolhapur" },
        { "@type": "City", "name": "Solapur" },
        { "@type": "Country", "name": "India" },
      ],
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: "4.9",
        bestRating: "5",
        ratingCount: "500",
      },
    },
    {
      "@type": "Service",
      "@id": `${PAGE_URL}#service`,
      name: "PhD and Master's Thesis Writing Services in Pune",
      serviceType: "Academic Research Consulting & Thesis Guidance",
      description:
        "Chapter-by-chapter PhD and Master's thesis writing guidance, research methodology design, statistical data analysis, editing, proofreading, and viva defence preparation in Pashan, Pune and online across India.",
      url: PAGE_URL,
      provider: { "@id": "https://www.clearbyresearch.com/#organization" },
      areaServed: { "@type": "City", "name": "Pune" },
      audience: {
        "@type": "EducationalAudience",
        educationalRole:
          "PhD, MPhil, MTech, MBA, MSc, and MA scholars",
      },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Thesis Guidance Modules",
        itemListElement: [
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Topic Selection and Research Problem Guidance",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Critical Literature Review Support",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Research Methodology Design",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Data Analysis and Statistics (SPSS, AMOS, SmartPLS, STATA, NVivo, R, Python, MATLAB)",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Chapter-by-Chapter Thesis Development",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Thesis Restructuring and Rewriting",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Editing, Proofreading, and University Formatting Compliance",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Plagiarism Check and Viva Defence Preparation",
            },
          },
        ],
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://www.clearbyresearch.com/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Services",
          item: "https://www.clearbyresearch.com/services",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "Thesis Writing",
          item: PAGE_URL,
        },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${PAGE_URL}#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "Will the thesis be original and free from plagiarism?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Every thesis we support is developed specifically around your research, your data, your objectives, your findings, and your academic context. We do not use templates or recycle content. Before handover, we recommend a plagiarism check to confirm originality.",
          },
        },
        {
          "@type": "Question",
          name: "Can you help me if I have only partially written my thesis?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Many scholars come to us with two or three chapters done but struggle to complete the rest. We pick up wherever you are, reviewing what has been written, ensuring consistency across chapters, and supporting the remaining sections through to a submission-ready draft.",
          },
        },
        {
          "@type": "Question",
          name: "How long does it take to complete a PhD thesis with your support?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "The timeline depends on how much work remains, the complexity of your research, and how available you are for consultations and feedback rounds. We work to your submission deadline and advise a realistic schedule from our first discussion.",
          },
        },
        {
          "@type": "Question",
          name: "Do you follow my university's thesis format?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. We review your university's thesis guidelines before any writing begins and structure every chapter to comply, including heading styles, chapter sequence, word counts, citation format, and submission requirements specific to your institution.",
          },
        },
        {
          "@type": "Question",
          name: "What disciplines do you cover for thesis writing support?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "We support PhD scholars across Management, Commerce, Engineering, Education, Social Sciences, Law, Health Sciences, Computer Science, Life Sciences, and more.",
          },
        },
        {
          "@type": "Question",
          name: "How does thesis writing connect to the editing stage?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Once your thesis draft is complete, the next step is a thorough edit and proofread before submission. Our Thesis Editing and Proofreading service ensures the final document is free from language errors, structural inconsistencies, and formatting issues.",
          },
        },
      ],
    },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  return generateServiceMetadata({ params: Promise.resolve({ slug: SLUG }) });
}

export default async function PhdThesisWritingServicesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(phdThesisJsonLd) }}
      />
      <ServiceDetailPage params={Promise.resolve({ slug: SLUG })} />
    </>
  );
}