export const COMPANY_GROUP_PILLS = [
  { id: 'All', label: 'All' },
  { id: 'Indian Tech & Startups', label: '🇮🇳 Indian Tech & Startups' },
  { id: 'Global Big Tech MNCs', label: '🌐 Global Big Tech MNCs' },
  { id: 'Indian IT & Consulting MNCs', label: '🇮🇳 Indian IT MNCs' },
  { id: 'Global AI Startups', label: '🚀 Global AI Startups' },
];

export const INDIA_CITIES = [
  'All India',
  'Bengaluru',
  'Chennai',
  'Hyderabad',
  'Pune',
  'Mumbai',
  'Delhi NCR',
  'Remote India',
];

export const DEFAULT_ROLE_FILTERS = [
  'AI / ML',
  'Backend',
  'Frontend / Fullstack',
  'Data',
  'DevOps / Cloud',
  'Product',
];

export const JOB_PORTALS_CONFIG = [
  // ==================== 1. INDIAN TECH & STARTUPS (14) ====================
  {
    id: 'razorpay',
    name: 'Razorpay',
    companyGroup: 'Indian Tech & Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'razorpaysoftwareprivatelimited',
    companyPortalUrl: 'https://razorpay.com/jobs/',
    indiaHubs: ['Bengaluru', 'Delhi NCR', 'Mumbai'],
  },
  {
    id: 'postman',
    name: 'Postman',
    companyGroup: 'Indian Tech & Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'postman',
    companyPortalUrl: 'https://www.postman.com/company/careers/',
    indiaHubs: ['Bengaluru', 'Remote India'],
  },
  {
    id: 'browserstack',
    name: 'BrowserStack',
    companyGroup: 'Indian Tech & Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'browserstack',
    companyPortalUrl: 'https://www.browserstack.com/careers',
    indiaHubs: ['Mumbai', 'Bengaluru', 'Remote India'],
  },
  {
    id: 'groww',
    name: 'Groww',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://groww.in/careers',
    companyPortalUrl: 'https://groww.in/careers',
    indiaHubs: ['Bengaluru'],
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    companyGroup: 'Indian Tech & Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'phonepe',
    companyPortalUrl: 'https://www.phonepe.com/careers/',
    indiaHubs: ['Bengaluru', 'Pune', 'Mumbai'],
  },
  {
    id: 'swiggy',
    name: 'Swiggy',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://careers.swiggy.com/',
    companyPortalUrl: 'https://careers.swiggy.com/',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Delhi NCR'],
  },
  {
    id: 'zomato',
    name: 'Zomato',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://www.zomato.com/careers',
    companyPortalUrl: 'https://www.zomato.com/careers',
    indiaHubs: ['Delhi NCR', 'Bengaluru'],
  },
  {
    id: 'zepto',
    name: 'Zepto',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://www.zeptonow.com/careers',
    companyPortalUrl: 'https://www.zeptonow.com/careers',
    indiaHubs: ['Mumbai', 'Bengaluru'],
  },
  {
    id: 'meesho',
    name: 'Meesho',
    companyGroup: 'Indian Tech & Startups',
    ats: 'lever',
    slugOrEndpoint: 'meesho',
    companyPortalUrl: 'https://www.meesho.io/jobs',
    indiaHubs: ['Bengaluru', 'Remote India'],
  },
  {
    id: 'cred',
    name: 'CRED',
    companyGroup: 'Indian Tech & Startups',
    ats: 'lever',
    slugOrEndpoint: 'cred',
    companyPortalUrl: 'https://careers.cred.club/',
    indiaHubs: ['Bengaluru'],
  },
  {
    id: 'freshworks',
    name: 'Freshworks',
    companyGroup: 'Indian Tech & Startups',
    ats: 'smartrecruiters',
    slugOrEndpoint: 'Freshworks',
    companyPortalUrl: 'https://www.freshworks.com/company/careers/',
    indiaHubs: ['Chennai', 'Bengaluru', 'Hyderabad'],
  },
  {
    id: 'zoho',
    name: 'Zoho',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://www.zoho.com/careers/',
    companyPortalUrl: 'https://www.zoho.com/careers/',
    indiaHubs: ['Chennai', 'Bengaluru', 'Hyderabad'],
  },
  {
    id: 'sarvam-ai-jobs',
    name: 'Sarvam AI',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://www.sarvam.ai/careers',
    companyPortalUrl: 'https://www.sarvam.ai/careers',
    indiaHubs: ['Bengaluru', 'Chennai'],
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    companyGroup: 'Indian Tech & Startups',
    ats: 'official',
    slugOrEndpoint: 'https://www.flipkartcareers.com/',
    companyPortalUrl: 'https://www.flipkartcareers.com/',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Delhi NCR'],
  },

  // ==================== 2. GLOBAL BIG TECH MNCS HIRING IN INDIA (14) ====================
  {
    id: 'nvidia-wd',
    name: 'NVIDIA',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/NVIDIAExternalCareerSite/jobs',
    companyPortalUrl: 'https://www.nvidia.com/en-us/about-nvidia/careers/',
    indiaHubs: ['Bengaluru', 'Pune', 'Hyderabad', 'Mumbai'],
  },
  {
    id: 'adobe-wd',
    name: 'Adobe',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://adobe.wd5.myworkdayjobs.com/wday/cxs/adobe/external_experienced/jobs',
    companyPortalUrl: 'https://www.adobe.com/careers.html',
    indiaHubs: ['Delhi NCR', 'Bengaluru'],
  },
  {
    id: 'salesforce-wd',
    name: 'Salesforce',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://salesforce.wd12.myworkdayjobs.com/wday/cxs/salesforce/External_Career_Site/jobs',
    companyPortalUrl: 'https://careers.salesforce.com/',
    indiaHubs: ['Hyderabad', 'Bengaluru', 'Mumbai'],
  },
  {
    id: 'cisco-wd',
    name: 'Cisco',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://cisco.wd5.myworkdayjobs.com/wday/cxs/cisco/Cisco_Careers/jobs',
    companyPortalUrl: 'https://jobs.cisco.com/',
    indiaHubs: ['Bengaluru', 'Chennai', 'Pune'],
  },
  {
    id: 'intel-wd',
    name: 'Intel',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://intel.wd1.myworkdayjobs.com/wday/cxs/intel/External/jobs',
    companyPortalUrl: 'https://jobs.intel.com/',
    indiaHubs: ['Bengaluru', 'Hyderabad'],
  },
  {
    id: 'walmart-wd',
    name: 'Walmart Global Tech',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'workday',
    slugOrEndpoint:
      'https://walmart.wd5.myworkdayjobs.com/wday/cxs/walmart/WalmartExternal/jobs',
    companyPortalUrl: 'https://careers.walmart.com/',
    indiaHubs: ['Bengaluru', 'Chennai'],
  },
  {
    id: 'atlassian',
    name: 'Atlassian',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.atlassian.com/company/careers',
    companyPortalUrl: 'https://www.atlassian.com/company/careers',
    indiaHubs: ['Bengaluru', 'Remote India'],
  },
  {
    id: 'uber',
    name: 'Uber',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.uber.com/in/en/careers/',
    companyPortalUrl: 'https://www.uber.com/in/en/careers/',
    indiaHubs: ['Bengaluru', 'Hyderabad'],
  },
  {
    id: 'visa-sr',
    name: 'Visa',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'smartrecruiters',
    slugOrEndpoint: 'Visa',
    companyPortalUrl: 'https://corporate.visa.com/en/careers.html',
    indiaHubs: ['Bengaluru', 'Mumbai'],
  },
  {
    id: 'google-official',
    name: 'Google',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint:
      'https://www.google.com/about/careers/applications/jobs/results/?location=India',
    companyPortalUrl:
      'https://www.google.com/about/careers/applications/jobs/results/?location=India',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Delhi NCR', 'Pune', 'Mumbai'],
  },
  {
    id: 'microsoft-official',
    name: 'Microsoft',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint:
      'https://jobs.careers.microsoft.com/global/en/search?lc=India',
    companyPortalUrl:
      'https://jobs.careers.microsoft.com/global/en/search?lc=India',
    indiaHubs: ['Hyderabad', 'Bengaluru', 'Delhi NCR'],
  },
  {
    id: 'amazon-official',
    name: 'Amazon',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.amazon.jobs/en/locations/india',
    companyPortalUrl: 'https://www.amazon.jobs/en/locations/india',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Chennai', 'Pune', 'Delhi NCR'],
  },
  {
    id: 'oracle-official',
    name: 'Oracle',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://careers.oracle.com/',
    companyPortalUrl: 'https://careers.oracle.com/',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Pune', 'Chennai'],
  },
  {
    id: 'qualcomm-official',
    name: 'Qualcomm',
    companyGroup: 'Global Big Tech MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://careers.qualcomm.com/',
    companyPortalUrl: 'https://careers.qualcomm.com/',
    indiaHubs: ['Hyderabad', 'Bengaluru', 'Chennai', 'Delhi NCR'],
  },

  // ==================== 3. INDIAN IT & CONSULTING MNCS (8) ====================
  {
    id: 'tcs',
    name: 'TCS',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.tcs.com/careers',
    companyPortalUrl: 'https://www.tcs.com/careers',
    indiaHubs: ['Mumbai', 'Chennai', 'Bengaluru', 'Hyderabad', 'Pune', 'Delhi NCR'],
  },
  {
    id: 'infosys',
    name: 'Infosys',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.infosys.com/careers/',
    companyPortalUrl: 'https://www.infosys.com/careers/',
    indiaHubs: ['Bengaluru', 'Pune', 'Hyderabad', 'Chennai'],
  },
  {
    id: 'wipro',
    name: 'Wipro',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://careers.wipro.com/',
    companyPortalUrl: 'https://careers.wipro.com/',
    indiaHubs: ['Bengaluru', 'Hyderabad', 'Chennai', 'Pune'],
  },
  {
    id: 'hcltech',
    name: 'HCLTech',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.hcltech.com/careers',
    companyPortalUrl: 'https://www.hcltech.com/careers',
    indiaHubs: ['Delhi NCR', 'Chennai', 'Bengaluru', 'Hyderabad'],
  },
  {
    id: 'cognizant',
    name: 'Cognizant',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://careers.cognizant.com/india-en/',
    companyPortalUrl: 'https://careers.cognizant.com/india-en/',
    indiaHubs: ['Chennai', 'Bengaluru', 'Hyderabad', 'Pune'],
  },
  {
    id: 'accenture-india',
    name: 'Accenture India',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.accenture.com/in-en/careers',
    companyPortalUrl: 'https://www.accenture.com/in-en/careers',
    indiaHubs: ['Bengaluru', 'Mumbai', 'Hyderabad', 'Chennai', 'Pune', 'Delhi NCR'],
  },
  {
    id: 'capgemini-india',
    name: 'Capgemini India',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.capgemini.com/in-en/careers/',
    companyPortalUrl: 'https://www.capgemini.com/in-en/careers/',
    indiaHubs: ['Mumbai', 'Bengaluru', 'Pune', 'Chennai', 'Hyderabad'],
  },
  {
    id: 'ltimindtree',
    name: 'LTIMindtree',
    companyGroup: 'Indian IT & Consulting MNCs',
    ats: 'official',
    slugOrEndpoint: 'https://www.ltimindtree.com/careers/',
    companyPortalUrl: 'https://www.ltimindtree.com/careers/',
    indiaHubs: ['Mumbai', 'Bengaluru', 'Chennai', 'Pune', 'Hyderabad'],
  },

  // ==================== 4. GLOBAL AI STARTUPS ====================
  {
    id: 'anthropic-gh',
    name: 'Anthropic',
    companyGroup: 'Global AI Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'anthropic',
    companyPortalUrl: 'https://www.anthropic.com/careers',
    indiaHubs: [],
  },
  {
    id: 'scaleai-gh',
    name: 'Scale AI',
    companyGroup: 'Global AI Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'scaleai',
    companyPortalUrl: 'https://scale.com/careers',
    indiaHubs: [],
  },
  {
    id: 'vercel-gh',
    name: 'Vercel',
    companyGroup: 'Global AI Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'vercel',
    companyPortalUrl: 'https://vercel.com/careers',
    indiaHubs: [],
  },
  {
    id: 'huggingface-gh',
    name: 'Hugging Face',
    companyGroup: 'Global AI Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'huggingface',
    companyPortalUrl: 'https://apply.workable.com/huggingface/',
    indiaHubs: [],
  },
  {
    id: 'databricks-gh',
    name: 'Databricks',
    companyGroup: 'Global AI Startups',
    ats: 'greenhouse',
    slugOrEndpoint: 'databricks',
    companyPortalUrl: 'https://www.databricks.com/company/careers',
    indiaHubs: ['Bengaluru'],
  },
  {
    id: 'cohere-lever',
    name: 'Cohere',
    companyGroup: 'Global AI Startups',
    ats: 'lever',
    slugOrEndpoint: 'cohere',
    companyPortalUrl: 'https://cohere.com/careers',
    indiaHubs: [],
  },
];

export function buildOfficialPortalSearchUrl(company, roleKeyword = '') {
  const base = company.companyPortalUrl || '';
  const kw = roleKeyword.trim();
  if (!kw) return base;
  if (base.includes('google.com/about/careers')) {
    return `${base}&q=${encodeURIComponent(kw)}`;
  }
  if (base.includes('jobs.careers.microsoft.com')) {
    return `${base}&q=${encodeURIComponent(kw)}`;
  }
  if (base.includes('amazon.jobs')) {
    return `https://www.amazon.jobs/en/search?base_query=${encodeURIComponent(
      kw
    )}&loc_query=India`;
  }
  return base;
}
