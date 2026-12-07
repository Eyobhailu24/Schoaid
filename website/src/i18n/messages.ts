export const locales = ['en', 'am'] as const;
export type Locale = typeof locales[number];

const en = {
  discover: 'Discover', saved: 'Saved', applications: 'My applications', admin: 'Admin',
  signIn: 'Sign in', signUp: 'Create account', signOut: 'Sign out', name: 'Name', email: 'Email', password: 'Password',
  heroTitle: 'Find a scholarship.\nPlan your next step.',
  heroText: 'Explore funding for study abroad, check the requirements, and keep your applications organized.',
  search: 'Search', searchHint: 'Scholarship, subject, or university', filters: 'Filters',
  scholarships: 'Scholarships', featured: 'Find scholarships', allLevels: 'All levels', allFunding: 'All funding', allStatuses: 'Any status',
  bachelor: 'Bachelor’s', master: 'Master’s', doctorate: 'PhD',
  full: 'Full funding', partial: 'Partial funding', unknown: 'See funding details',
  open: 'Open', upcoming: 'Upcoming', closed: 'Closed', 'check-source': 'Check official dates',
  deadline: 'Deadline', noDeadline: 'See official source', verified: 'Last checked', funding: 'What it covers',
  eligibility: 'Who can apply', summary: 'About this scholarship', source: 'Official source',
  officialApply: 'Open official application', start: 'Start checklist', viewChecklist: 'Open checklist',
  save: 'Save', unsave: 'Remove from saved', loading: 'Loading…', working: 'Saving…',
  noResults: 'No scholarships match these filters.', noSaved: 'Your saved scholarships will appear here.',
  noApplications: 'Start a checklist from a scholarship page to track the steps here.',
  previous: 'Previous', next: 'Next', completed: 'complete', genericError: 'Something went wrong. Try again.',
  needLogin: 'Sign in to save scholarships and track your applications.', signInUnavailable: 'Sign-in is temporarily unavailable.',
  browseAll: 'Browse scholarships', signedIn: 'Account', home: 'Home', language: 'አማርኛ',
  englishFallback: 'This listing is available in English.', allowPassword: 'Use at least 10 characters.',
  google: 'Continue with Google', review: 'Editorial review', access: 'Access control', destination: 'Destination', allCountries: 'Any destination',
  setupError: 'The catalog is temporarily unavailable.', retry: 'Try again',
  tasks: { '01-eligibility': 'Check the official requirements', '02-deadline': 'Confirm the application deadline',
    '03-documents': 'Prepare the required documents', '04-apply': 'Submit on the official website' },
};

const am: typeof en = {
  discover: 'ፈልግ', saved: 'የተቀመጡ', applications: 'ማመልከቻዎቼ', admin: 'አስተዳደር',
  signIn: 'ግባ', signUp: 'መለያ ፍጠር', signOut: 'ውጣ', name: 'ስም', email: 'ኢሜይል', password: 'የይለፍ ቃል',
  heroTitle: 'ስኮላርሺፕ ያግኙ።\nቀጣዩን እርምጃ ያቅዱ።',
  heroText: 'በውጭ አገር ለመማር የገንዘብ ድጋፍ ይፈልጉ፣ መስፈርቶችን ይመልከቱ፣ ማመልከቻዎችዎንም ይከታተሉ።',
  search: 'ፈልግ', searchHint: 'ስኮላርሺፕ፣ የትምህርት መስክ ወይም ዩኒቨርሲቲ', filters: 'ማጣሪያዎች',
  scholarships: 'ስኮላርሺፖች', featured: 'ስኮላርሺፕ ያግኙ', allLevels: 'ሁሉም ደረጃዎች', allFunding: 'ሁሉም የድጋፍ ዓይነቶች', allStatuses: 'ሁሉም ሁኔታዎች',
  bachelor: 'የመጀመሪያ ዲግሪ', master: 'ማስተርስ', doctorate: 'ዶክትሬት',
  full: 'ሙሉ ድጋፍ', partial: 'ከፊል ድጋፍ', unknown: 'የድጋፍ ዝርዝሩን ይመልከቱ',
  open: 'ክፍት', upcoming: 'በቅርቡ ይከፈታል', closed: 'ተዘግቷል', 'check-source': 'ኦፊሴላዊ ቀኖቹን ይመልከቱ',
  deadline: 'የመዝጊያ ቀን', noDeadline: 'ኦፊሴላዊውን ምንጭ ይመልከቱ', verified: 'የተረጋገጠበት ቀን', funding: 'የሚሸፍነው ወጪ',
  eligibility: 'ማን ማመልከት ይችላል?', summary: 'ስለዚህ ስኮላርሺፕ', source: 'ኦፊሴላዊ ምንጭ',
  officialApply: 'ኦፊሴላዊ ማመልከቻውን ክፈት', start: 'የተግባር ዝርዝር ጀምር', viewChecklist: 'ዝርዝሩን ክፈት',
  save: 'አስቀምጥ', unsave: 'ከተቀመጡት አስወግድ', loading: 'በመጫን ላይ…', working: 'በማስቀመጥ ላይ…',
  noResults: 'ከማጣሪያዎቹ ጋር የሚዛመድ ስኮላርሺፕ የለም።', noSaved: 'ያስቀመጧቸው ስኮላርሺፖች እዚህ ይታያሉ።',
  noApplications: 'ከስኮላርሺፕ ገጹ የተግባር ዝርዝር ይጀምሩና እዚህ ይከታተሉ።',
  previous: 'ቀዳሚ', next: 'ቀጣይ', completed: 'ተጠናቋል', genericError: 'ስህተት ተፈጥሯል። እንደገና ይሞክሩ።',
  needLogin: 'ስኮላርሺፖችን ለማስቀመጥና ማመልከቻዎችን ለመከታተል ይግቡ።', signInUnavailable: 'መግባት ለጊዜው አይቻልም።',
  browseAll: 'ስኮላርሺፖችን ይመልከቱ', signedIn: 'መለያ', home: 'መነሻ', language: 'English',
  englishFallback: 'ይህ ማስታወቂያ በእንግሊዝኛ ይገኛል።', allowPassword: 'ቢያንስ 10 ቁምፊዎችን ይጠቀሙ።',
  google: 'በGoogle ይግቡ', review: 'የይዘት ግምገማ', access: 'የፈቃድ ቁጥጥር', destination: 'መዳረሻ', allCountries: 'ሁሉም መዳረሻዎች',
  setupError: 'ዝርዝሩ ለጊዜው አይገኝም።', retry: 'እንደገና ይሞክሩ',
  tasks: { '01-eligibility': 'ኦፊሴላዊ መስፈርቶቹን ያረጋግጡ', '02-deadline': 'የመዝጊያ ቀኑን ያረጋግጡ',
    '03-documents': 'አስፈላጊ ሰነዶችን ያዘጋጁ', '04-apply': 'በኦፊሴላዊው ገጽ ያመልክቱ' },
};

export const messages = { en, am };
export type MessageKey = Exclude<keyof typeof en, 'tasks'>;
